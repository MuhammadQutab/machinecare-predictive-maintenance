# MachineCare | Predictive maintenance automation

[Open the web app](https://muhammadqutab.github.io/machinecare-predictive-maintenance/) · [Explore the dashboard](https://muhammadqutab.github.io/machinecare-predictive-maintenance/#dashboard)

MachineCare turns six readings into a failure probability, a suggested maintenance schedule and plain-language warnings. Operators can ask follow-up questions using their latest readings. The demo uses synthetic data. Consult a qualified technician before repairs.

## How the automation works

```mermaid
flowchart TD
  CSV["machine_data.csv"] --> Train["Colab · PyTorch training"]
  Train --> Model["maintenance_model.pt"]
  Model --> Infer["Shared prediction function"]
  Model --> Eval["Test evaluation"]
  CSV --> Eval
  Eval --> JSON["dashboard_data.json"]
  JSON --> Dash["Dashboard"]
  Web["Predict and Chat"] --> N["n8n webhooks"]
  N -. "Workflow routing pending export" .-> Tools["FastMCP tools"]
  Tools --> Infer
  Tools --> Rules["Reading checks and scheduling"]
  API["FastAPI POST /predict"] --> Infer
  N --> Results["Result card or chat reply"]
```

The Colab notebook hosts FastAPI and FastMCP. The MCP tools call the Python prediction function directly. FastAPI exposes that same function over HTTP. The browser calls two n8n webhooks. The workflow exports are needed to confirm which nodes each request passes through.

## Training and evaluation

The final notebook is `predictive_maintenance.ipynb`. It reads 3,000 rows from `machine_data.csv`, including 804 failures. It encodes machine quality as three indicators and combines them with five numerical readings. A stratified split assigns 2,100 rows to training, 450 to validation and 450 to testing. Scaling uses training statistics only.

The PyTorch network has eight inputs, hidden layers of 64 and 32 units with ReLU and 10% dropout, and one output. A sigmoid converts the output into a probability. A probability of 0.5 or higher returns **Failure risk**. The checkpoint stores the weights, scaling statistics, training history and metrics.

| Test result | Value |
| --- | ---: |
| Accuracy | 92.67% |
| Precision | 81.29% |
| Recall | 94.17% |
| F1 | 87.26% |
| ROC AUC | 0.9772 |

The model detected 113 of 120 failures and missed seven. It raised 26 false alarms among 330 non-failures. These results describe the synthetic test split. The dashboard reads a static export, while recent predictions are saved locally in the browser.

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

The following paths describe the planned source layout. These files are pending publication.

| Path | Purpose |
| --- | --- |
| data/machine_data.csv | Synthetic training data |
| notebooks/predictive_maintenance.ipynb | Final training, API, MCP and dashboard export notebook |
| models/maintenance_model.pt | PyTorch checkpoint used by the notebook |
| workflows/ | Sanitised n8n exports for prediction, chat and any called sub-workflows |

## Run and check

Serve the repository root with `python -m http.server 8000` and open http://localhost:8000/. The dashboard reads the included JSON. Prediction and chat require active n8n workflows and their configured services. GitHub Pages publishes the root of main. Keep API keys, secret MCP URLs and n8n credentials out of public files.

Run `python verify_dashboard.py` to check the test counts and metrics. Pass the CSV path as an argument to check the source data too.

1. Navigate between Home, Predict, Dashboard and Chat.
2. Flip the spindle card and follow the shortcut to the speed field.
3. Try both example presets and check that sliders match the numeric inputs.
4. Submit a prediction and check the probability, schedule and warnings.
5. Filter the histogram and scatter plot, then check the latest prediction in history.
6. Ask about the latest readings in Chat and clear the session.
