"""Run offline in the training environment. Keep the output private."""
import base64
import math
import os
from pathlib import Path
import struct
import sys
import torch

checkpoint = torch.load(sys.argv[1], weights_only=True, map_location="cpu")
features = ['air_temp_c', 'process_temp_c', 'rotational_speed_rpm', 'torque_nm',
            'tool_wear_min', 'type_L', 'type_M', 'type_H']
if checkpoint["features"] != features or any(x <= 0 for x in checkpoint["std"]):
    raise ValueError("Unexpected feature order or scale")
values = [*checkpoint["mean"], *checkpoint["std"]]
for layer, rows, cols in [(0,64,8), (3,32,64), (6,1,32)]:
    for key, shape in [('weight',(rows,cols)), ('bias',(rows,))]:
        tensor = checkpoint["model_state"][f"{layer}.{key}"]
        if tuple(tensor.shape) != shape:
            raise ValueError("Unexpected model architecture")
        values.extend(tensor.flatten().tolist())
if not all(map(math.isfinite, values)):
    raise ValueError("Invalid parameters")
data = base64.b64encode(struct.pack("<2705f", *values))
output = Path.home() / "machinecare-model.b64"
with os.fdopen(os.open(output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as f:
    f.write(data)
print("Private MODEL_B64 file saved to", output)
