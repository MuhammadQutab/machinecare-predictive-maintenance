"""MachineCare inference and stateless MCP tools for Vercel."""
import base64
import math
import os
import struct
from typing import Literal

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import BaseModel, ConfigDict, Field

app = FastAPI(title="MachineCare")
app.add_middleware(CORSMiddleware, allow_origins=["https://muhammadqutab.github.io"],
                   allow_methods=["POST", "GET"], allow_headers=["Content-Type"])
domain = os.getenv("VERCEL_PROJECT_PRODUCTION_URL", "machinecare-model-qutab.vercel.app")
weights = struct.unpack("<2705f", base64.b64decode(os.environ["MODEL_B64"], validate=True))


class Reading(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")
    machine_type: Literal["L", "M", "H"]
    air_temp_c: float
    process_temp_c: float
    rotational_speed_rpm: float = Field(gt=0)
    torque_nm: float = Field(ge=0)
    tool_wear_min: float = Field(ge=0)


def probability(r):
    values = [r.air_temp_c, r.process_temp_c, r.rotational_speed_rpm, r.torque_nm,
              r.tool_wear_min, *(r.machine_type == k for k in "LMH")]
    x = [(v - weights[i]) / weights[8+i] for i, v in enumerate(values)]
    pos = 16
    for size in (64, 32, 1):
        width = len(x)
        bias = pos + width * size
        y = [weights[bias+i] + sum(v * weights[pos+i*width+j] for j,v in enumerate(x))
             for i in range(size)]
        x = [max(0, v) for v in y] if size > 1 else y
        pos = bias + size
    return 1 / (1 + math.exp(-max(-700, min(700, x[0]))))


def find_warnings(air_temp_c, process_temp_c, rotational_speed_rpm, torque_nm, tool_wear_min):
    power = torque_nm * rotational_speed_rpm * 0.10472
    found = []
    if tool_wear_min > 180: found.append('Tool wear is high (above 180 min)')
    if torque_nm > 50: found.append('Torque is high (above 50 Nm)')
    if process_temp_c - air_temp_c < 9 and rotational_speed_rpm < 1450: found.append('Possible poor cooling at low speed')
    if power > 7800: found.append('Power is high (above 7800 W)')
    if power < 3800: found.append('Power is low (below 3800 W)')
    if tool_wear_min * torque_nm > 8500: found.append('Worn tool under heavy load')
    ranges = {'air temperature': (air_temp_c, 21, 33), 'process temperature': (process_temp_c, 29, 44),
              'speed': (rotational_speed_rpm, 1100, 2200), 'torque': (torque_nm, 10, 75), 'tool wear': (tool_wear_min, 0, 250)}
    for name, (value, low, high) in ranges.items():
        if not low <= value <= high:
            found.append(f'{name} is outside the training data ({low} to {high}), so the prediction is less reliable')
    return found


@app.get("/")
def health():
    return {"service":"MachineCare", "status":"ready", "tools":3}


@app.post("/predict")
def predict(reading: Reading):
    p = probability(reading)
    score = round(p, 3)
    when = ("Stop and inspect now" if score >= .8 else "Inspect within 24 hours" if score >= .5
            else "Check this week" if score >= .2 else "Routine maintenance")
    return dict(ok=True, failure_probability=score, prediction="Failure risk" if p >= .5 else "Fine",
                schedule=when, warnings=find_warnings(**reading.model_dump(exclude={"machine_type"})))


async def run_model(machine_type, air_temp_c, process_temp_c, rotational_speed_rpm, torque_nm, tool_wear_min):
    reading = Reading(**locals())
    # Keep the HTTP request in-process to avoid a recursive serverless invocation.
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                 base_url="https://" + domain) as client:
        response = await client.post("/predict", json=reading.model_dump())
    response.raise_for_status()
    return response.json()


async def predict_failure(machine_type: Literal['L', 'M', 'H'], air_temp_c: float, process_temp_c: float,
                    rotational_speed_rpm: float, torque_nm: float, tool_wear_min: float) -> dict:
    """Predict machine failure with the trained model. Temperatures in Celsius, speed in rpm, torque in Nm, tool wear in minutes."""
    return await run_model(machine_type, air_temp_c, process_temp_c, rotational_speed_rpm, torque_nm, tool_wear_min)

def check_machine_health(air_temp_c: float, process_temp_c: float, rotational_speed_rpm: float,
                         torque_nm: float, tool_wear_min: float) -> dict:
    """List unusual readings using simple rules. These are likely reasons for risk, not an explanation of the model."""
    return {'warnings': find_warnings(air_temp_c, process_temp_c, rotational_speed_rpm, torque_nm, tool_wear_min)}

async def maintenance_schedule(machine_type: Literal['L', 'M', 'H'], air_temp_c: float, process_temp_c: float,
                         rotational_speed_rpm: float, torque_nm: float, tool_wear_min: float) -> dict:
    """Suggest when to do maintenance, using the model result and simple rules."""
    return await run_model(machine_type, air_temp_c, process_temp_c, rotational_speed_rpm, torque_nm, tool_wear_min)


class ToolEndpoint:
    async def __call__(self, scope, receive, send):
        security = TransportSecuritySettings(enable_dns_rebinding_protection=True,
            allowed_hosts=[domain, "127.0.0.1:*", "localhost:*","testserver"],
            allowed_origins=["https://" + domain])
        server = FastMCP("MachineCare", stateless_http=True, json_response=True,
                         streamable_http_path="/mcp", transport_security=security)
        for tool in (predict_failure, maintenance_schedule, check_machine_health):
            server.add_tool(tool)
        handler = server.streamable_http_app()
        async with server.session_manager.run():
            await handler(scope, receive, send)


app.router.add_route("/mcp", ToolEndpoint(), methods=["GET","POST","DELETE"])
