"""Máy chủ cục bộ cho SwarmLab. Chạy bằng python3 app.py."""
import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from simulation import simulate
from paper3 import baseline, experiments, simulate_paper

WEB = Path(__file__).parent / "web"
ASSETS = {"/": ("home.html", "text/html"), "/swarm": ("index.html", "text/html"),
          "/paper": ("paper.html", "text/html"), "/paper.js": ("paper.js", "text/javascript"),
          "/transport.css": ("transport.css", "text/css"), "/style.css": ("style.css", "text/css"),
          "/ui.js": ("ui.js", "text/javascript"), "/mark.svg": ("mark.svg", "image/svg+xml")}


class Handler(BaseHTTPRequestHandler):
    def send_data(self, data, mime, code=200):
        self.send_response(code)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        url = urlsplit(self.path)
        path, query = url.path, url.query
        if path in ASSETS:
            name, mime = ASSETS[path]
            self.send_data((WEB / name).read_bytes(), mime)
        elif path == "/api/paper/experiments":
            self.send_data(json.dumps(experiments()).encode(), "application/json")
        elif path == "/api/paper":
            try:
                params = parse_qs(query, keep_blank_values=True)
                if not params.keys() <= {"number"}:
                    raise ValueError
                result = simulate_paper(int(params.get("number", ["9"])[0]))
                if result["trial"][0]:
                    result["baseline"] = baseline(result["romi"])
            except ValueError:
                self.send_data(b'{"error":"Invalid experiment"}', "application/json", 400)
                return
            self.send_data(json.dumps(result, separators=(",", ":")).encode(), "application/json")
        elif path == "/api/simulate":
            try:
                args = {k: int(v[0]) for k, v in parse_qs(query, keep_blank_values=True).items()}
                if not args.keys() <= {"n", "loss", "dos", "safety"}:
                    raise ValueError
                if any(args.get(k, 1) not in (0, 1) for k in ("dos", "safety")):
                    raise ValueError
                result = simulate(args.get("n", 6), args.get("loss", 0),
                                  bool(args.get("dos", 1)), bool(args.get("safety", 1)))
            except ValueError:
                self.send_data(b'{"error":"Invalid settings"}', "application/json", 400)
                return
            self.send_data(json.dumps(result, separators=(",", ":")).encode(), "application/json")
        else:
            self.send_error(404)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="SwarmLab")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        print(f"SwarmLab  http://127.0.0.1:{server.server_port}  (Ctrl+C để dừng)", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
