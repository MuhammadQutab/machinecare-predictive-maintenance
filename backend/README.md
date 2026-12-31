# MachineCare on Vercel

The live [health check](https://machinecare-model-qutab.vercel.app/) reports readiness. The public demo accepts synthetic readings without authentication. Never send confidential data. Before industrial use, restrict access, set rate limits and validate on real equipment.

## Updating the model

1. Keep the original Drive file `predictive_maintenance/maintenance_model.pt`. In the training environment with PyTorch installed, run `python backend/export.py /path/to/maintenance_model.pt`. Use only a trusted checkpoint. The script writes a private file in your home directory and refuses to overwrite it.
2. Set the file contents as the sensitive production variable `MODEL_B64` in Vercel. Keep the file out of Git and delete the temporary copy after use. Base64 is only an encoding.
3. Deploy `main.py` and `requirements.txt` from this folder to the existing FastAPI project. This release was deployed directly. Pushing to GitHub alone updates Pages, not the Vercel service.
4. Test both example buttons on Pages. Check the n8n execution for a successful tool call. If changing domains, update both MCP nodes and the fallback in config.js. Adjust CORS for a different frontend.

The API uses the saved scaling parameters, linear layers and ReLU activations with dropout disabled. It uses Python arithmetic, so rounding can differ slightly from PyTorch. Training and the dashboard export remain in the notebook. The deployed model does not read Drive during requests.
