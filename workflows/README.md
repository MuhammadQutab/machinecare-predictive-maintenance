# Run the MachineCare automation

Import [predictive-maintenance.json](predictive-maintenance.json) once. Both branches are on the same canvas. The public copy is inactive and omits private endpoints, credential references, instance metadata and saved execution data. For an existing installation, keep the current webhooks and Gemini credential. Update both MCP nodes to the URL from section 10 of the revised notebook.

## Connect your services

1. Start a compatible FastMCP service exposing `maintenance_schedule`, `predict_failure` and `check_machine_health`. The original demo runs the service in Colab with the PyTorch checkpoint. Follow the [training instructions](../README.md#reproduce-the-demonstration) to generate the checkpoint from the included CSV and notebook.
2. For a new installation only, create a workflow and choose **Import from File**. Select the combined JSON.
3. In **Call MCP Tool** and **MCP Tools**, replace the example.invalid address with your own streamable HTTP MCP endpoint. Keep any secret path private. Update both nodes when a temporary tunnel changes.
4. In **Gemini**, select your own Google Gemini credential and confirm that the selected model is available. The prediction branch does not use Gemini.
5. Set the allowed origins on both webhooks for your frontend. Publish the workflow and copy the production URLs from **Predict Webhook** and **Chat Webhook** into your own deployment’s PREDICT_URL and CHAT_URL in [config.js](../config.js). The report uses pm-predict and pm-chat as route labels. This portable export uses machinecare-predict and machinecare-chat. Use the URLs displayed by your n8n instance. Only public webhook addresses belong in browser code.
6. Send the following examples as JSON POST requests to the corresponding webhooks. Use a new session ID for each independent chat.

## Prediction test

```json
{"machine_type":"L","air_temp_c":29,"process_temp_c":37,"rotational_speed_rpm":1300,"torque_nm":62,"tool_wear_min":230}
```

Check for `ok`, `failure_probability`, `prediction`, `schedule` and `warnings`. The probability is a fraction from 0 to 1. The web app converts it to a percentage. If no probability is found, **Format Result** returns an error. If the MCP call itself fails, check the service and tunnel in the n8n execution log.

## Chat test

```json
{"sessionId":"demo-01","message":"What is torque?","readings":null}
```

Check for a JSON object with a text field named `reply`. For a prediction question, replace null with the six readings above. Confirm that the agent calls an MCP tool and uses the provided readings.
