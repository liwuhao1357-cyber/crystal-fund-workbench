"""Local UI preview with read-only access to the published site's saved data."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen


PUBLIC = Path(__file__).resolve().parent / "public"
REMOTE = "https://jimi-risk-workbench.netlify.app"
PORT = 8764


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC), **kwargs)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in {"/api/snapshot", "/api/products", "/api/update-status", "/api/fund-option"}:
            try:
                with urlopen(Request(REMOTE + self.path, headers={"Accept": "application/json"}), timeout=30) as response:
                    data = response.read()
                    self.send_response(response.status)
                    self.send_header("Content-Type", "application/json; charset=utf-8")
                    self.send_header("Cache-Control", "no-store")
                    self.send_header("Content-Length", str(len(data)))
                    self.end_headers()
                    self.wfile.write(data)
            except HTTPError as error:
                self.send_error(error.code, error.reason)
            except Exception as error:
                self.send_error(502, str(error))
            return
        super().do_GET()

    def do_POST(self):
        self.send_error(405, "Local preview does not start collection jobs")


if __name__ == "__main__":
    print(f"Local preview: http://127.0.0.1:{PORT}/", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), PreviewHandler).serve_forever()
