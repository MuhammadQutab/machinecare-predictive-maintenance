# MachineCare | Predictive maintenance automation

[Open the web app](https://muhammadqutab.github.io/machinecare-predictive-maintenance/) · [Explore the dashboard](https://muhammadqutab.github.io/machinecare-predictive-maintenance/#dashboard)

MachineCare turns six readings into a failure probability, a suggested maintenance schedule and plain-language warnings. Operators can ask follow-up questions using their latest readings. The demo uses synthetic data. Consult a qualified technician before repairs.

[![MachineCare home with the drive assembly highlighted after a failure prediction](docs/screenshots/home.webp)](https://muhammadqutab.github.io/machinecare-predictive-maintenance/)

[View the n8n workflow](workflows/predictive-maintenance.json) · [Setup and test requests](workflows/README.md) · [View screenshots](#app-gallery)

[Dataset](data/machine_data.csv) · [Final notebook](notebooks/predictive_maintenance.ipynb) · [Open in Colab](https://colab.research.google.com/github/MuhammadQutab/machinecare-predictive-maintenance/blob/main/notebooks/predictive_maintenance.ipynb)

## One n8n workflow, two routes

The [combined export](workflows/predictive-maintenance.json) contains ten nodes and two POST webhooks. **Predict** always calls the maintenance tool directly. **Chat** uses Gemini to explain readings and calls MCP tools when a question requires a prediction.

```mermaid
flowchart TD
  UI["MachineCare web app"] --> P["Predict Webhook"]
  UI --> C["Chat Webhook"]
  P --> T["Call MCP Tool"]
  T --> S["maintenance_schedule"]
  S --> F["Format Result"]
  F --> R["Send Result"]
  C --> A["AI Agent"]
  G["Gemini Flash Lite"] --> A
  M["Session memory"] --> A
  A <--> X["MCP Tools"]
  A --> Y["Send Reply"]
```

**Prediction.** The browser sends machine quality, two temperatures, speed, torque and tool use. The formatter searches the MCP response for a failure probability and returns the result or an error. The browser displays the risk, recommended schedule and rule-based warnings.

**Chat.** The agent receives the user's message and, when available, the most recent readings. The Memory node uses the browser session ID and a context window of eight. The agent can call the model through MCP. Gemini writes the explanation.

## From training to inference

```mermaid
flowchart TD
  CSV["machine_data.csv"] --> Train["Colab · PyTorch training"]
  Train --> Model["maintenance_model.pt"]
  Model --> Infer["PyTorch inference"]
  Model --> Eval["Test evaluation"]
  CSV --> Eval
  Eval --> JSON["dashboard_data.json"]
  JSON --> Dash["Dashboard"]
  N["n8n clients"] --> Tools["FastMCP tools"]
  Tools -->|HTTP POST with JSON| API
  Tools --> Rules["Reading checks and scheduling"]
  API["FastAPI POST /predict"] --> Infer
```

The Colab notebook hosts FastAPI and FastMCP. Both n8n branches use MCP. The tools `predict_failure` and `maintenance_schedule` send six readings as JSON to `http://127.0.0.1:8000/predict` with an `x-api-key` header. FastAPI validates the request and runs the PyTorch model. The MCP server reads the JSON response, and the scheduling tool adds a recommendation and warnings. `check_machine_health` runs the warning rules locally. The REST traffic stays inside the Colab runtime.

## App gallery

| Component guide | Failure prediction |
| --- | --- |
| [![Cutting tool flip card explaining time in use](docs/screenshots/components.webp)](docs/screenshots/components.webp) | [![Six readings and the result for a worn tool](docs/screenshots/prediction.webp)](docs/screenshots/prediction.webp) |
| **Model dashboard** | **Maintenance assistant** |
| [![Test metrics and failure filters](docs/screenshots/dashboard.webp)](docs/screenshots/dashboard.webp) | [![Dark mode chat and suggested questions](docs/screenshots/assistant.webp)](docs/screenshots/assistant.webp) |

The report also describes an n8n MCP Server Trigger workflow that calls FastAPI over HTTP. The export here covers the final web API with two MCP clients. The separate server and development test workflows are not in this export.

## Training and evaluation

The initial benchmark compared logistic regression, a decision tree, random forest and gradient boosting using five-fold cross-validation. Random forest had the highest baseline F1. It used a different 600-row test set, so the scores are not directly comparable.

The final notebook is `predictive_maintenance.ipynb`. It reads 3,000 unique synthetic rows with no missing values, including 804 failures (26.8%). It encodes machine quality as three indicators and combines them with five numerical readings. A stratified split assigns 2,100 rows to training, 450 to validation and 450 to testing. All eight inputs are standardised using training statistics only.

The PyTorch network has eight inputs, hidden layers of 64 and 32 units with ReLU and 10% dropout, and one output. A sigmoid converts the output into a probability. A probability of 0.5 or higher returns **Failure risk**. Training uses 50 epochs, batches of 32, weighted binary cross-entropy and Adam with a learning rate of 0.001 and weight decay of 0.0001. The notebook restores the weights with the lowest validation loss. The checkpoint stores the weights, scaling statistics, training history and metrics.

| Test result | Value |
| --- | ---: |
| Accuracy | 92.67% |
| Precision | 81.29% |
| Recall | 94.17% |
| F1 | 87.26% |
| ROC AUC | 0.9772 |

The model detected 113 of 120 failures and missed seven. It raised 26 false alarms among 330 non-failures. These results describe the synthetic test split. The dashboard reads a static export, while recent predictions are saved locally in the browser.

## What a prediction means

The model predicts a class from the unrounded probability. The API rounds the probability to three decimal places before the scheduling tool applies these thresholds.

| Returned probability | Demo recommendation |
| --- | --- |
| Below 0.20 | Routine maintenance |
| 0.20 to below 0.50 | Check this week |
| 0.50 to below 0.80 | Inspect within 24 hours |
| 0.80 or above | Stop and inspect now |

For the **Worn & overloaded** preset (L, 29 °C, 37 °C, 1,300 rpm, 62 Nm, 230 minutes), the reported run returned 1.000 after rounding and **Stop and inspect now**. Five rules flagged tool wear, high torque, possible poor cooling at low speed, high power and wear under heavy load. These warnings describe the readings independently of the neural network. The synthetic thresholds are unsuitable as real equipment limits.

## Services and tools

| Component | Responsibility |
| --- | --- |
| Google Colab, pandas, NumPy, scikit-learn | Prepare data, split samples and measure performance |
| PyTorch | Train the network and run inference |
| FastAPI, Pydantic, Uvicorn | Validate readings and serve GET / and authenticated POST /predict |
| FastMCP | Expose predict_failure, check_machine_health and maintenance_schedule |
| Cloudflare Quick Tunnels | Connect the running Colab services to external clients during the demo |
| n8n | Receive prediction and chat requests and return JSON |
| HTML, CSS, JavaScript, Three.js, Chart.js | Render the machine, controls, dashboard and chat on GitHub Pages |

## Repository contents

The published web client lives at the repository root. [index.html](index.html) defines the views, [style.css](style.css) provides layout and animation, [scene.js](scene.js) renders the machine, and [app.js](app.js) handles interactions. [config.js](config.js) contains the public webhook addresses. [dashboard_data.json](dashboard_data.json) contains aggregate metrics and chart data.

The [workflow folder](workflows/) includes the import file and setup guide. The [CSV](data/machine_data.csv) and [notebook](notebooks/predictive_maintenance.ipynb) are included. Training generates the checkpoint in your Drive. The checkpoint is excluded from Git.

## Reproduce the demonstration

1. Create a folder named `predictive_maintenance` in My Drive and upload [machine_data.csv](data/machine_data.csv) into it.
2. Open the notebook in Colab using the link above. Mount Drive, then run the preparation, training, evaluation and save cells in order. This writes `maintenance_model.pt` in that folder. Back up any previous checkpoint first.
3. Run the FastAPI and Python MCP cells. Keep the Colab session running. The REST endpoint requires an `x-api-key` header. The MCP tunnel URL contains a secret. Keep both private and clear outputs before sharing a notebook.
4. Follow the [n8n guide](workflows/README.md) to configure both MCP clients and Gemini. Refresh the temporary addresses after restarting Colab.
5. Run the dashboard export cell to download `dashboard_data.json`. Replace the root JSON file in your own deployment to show your new results. Retraining can change the scores. The existing dashboard works while Colab is offline.

## Verify the MCP to FastAPI connection

With an existing checkpoint at `MyDrive/predictive_maintenance/maintenance_model.pt`, mount Drive in the setup section and run sections 7–10 in a fresh Colab runtime. Skip training and the dashboard export. Run section 11 to exercise both tools through the MCP client. The FastAPI logs should show one 401 for the missing key and two 200 responses for the authenticated tool requests.

To demonstrate agent use, update both MCP endpoints in n8n, publish the workflow and ask Chat to predict the risk for the worn example. Check the agent’s tool call in the n8n execution and the matching POST in the FastAPI logs. Keep keys and private tunnel URLs out of screenshots.

## Run and check

Serve the repository root with `python -m http.server 8000` and open http://localhost:8000/. The dashboard reads the included JSON. Prediction and chat require active n8n workflows and their configured services. GitHub Pages publishes the root of main. Keep API keys, secret MCP URLs and n8n credentials out of public files.

Run `python verify_dashboard.py` to check the test counts and metrics. Run `python verify_dashboard.py data/machine_data.csv` to include source counts and failure rates by machine type.

1. Navigate between Home, Predict, Dashboard and Chat.
2. Flip the spindle card and follow the shortcut to the speed field.
3. Try both example presets and check that sliders match the numeric inputs.
4. Submit a prediction and check the probability, schedule and warnings.
5. Filter the histogram and scatter plot, then check the latest prediction in history.
6. Ask about the latest readings in Chat and clear the session.
