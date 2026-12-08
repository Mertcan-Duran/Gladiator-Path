"""Local HTTP server for LUDUS SANGUINIS with proper ES module MIME types."""
import argparse
import http.server
import os
import socketserver
import threading
import webbrowser


class RomanHTTPHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    parser = argparse.ArgumentParser(description="Serve LUDUS SANGUINIS locally.")
    parser.add_argument("--port", type=int, default=8421, help="Port to listen on (default: 8421)")
    parser.add_argument("--no-open", action="store_true", help="Do not automatically open browser")
    args = parser.parse_args()

    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    url = f"http://127.0.0.1:{args.port}/"

    with ReusableTCPServer(("127.0.0.1", args.port), RomanHTTPHandler) as httpd:
        print(f"LUDUS SANGUINIS serving at {url}")
        if not args.no_open:
            threading.Timer(0.6, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down Ludus server.")


if __name__ == "__main__":
    main()
