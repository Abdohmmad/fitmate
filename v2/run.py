"""Starts FitMate.

  python run.py                 on this computer:  http://localhost:8000
  python run.py --phone         on your phone too, over the same Wi-Fi (https, so the camera works)
  python run.py create-admin    makes an admin account
  python run.py check-ai        asks the AI one real question, to see that the key works
"""
import argparse
import errno
import getpass
import ipaddress
import os
import socket
import ssl
import sys
from datetime import datetime, timedelta, timezone


def lan_address():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("192.0.2.1", 9))  # nothing is sent: this only asks the system which address it would use
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def certificate(folder, address):
    """Phones allow the camera only on https. This makes a certificate for this computer, once per address."""
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID

    path = folder / f"phone-{address.replace('.', '-')}.pem"
    if not path.exists():
        key, name = ec.generate_private_key(ec.SECP256R1()), x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "FitMate on this computer")])
        start = datetime.now(timezone.utc) - timedelta(days=1)
        cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number())
                .not_valid_before(start).not_valid_after(start + timedelta(days=397))
                .add_extension(x509.SubjectAlternativeName([x509.DNSName("localhost"), x509.IPAddress(ipaddress.ip_address(address))]), critical=False)
                .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True).sign(key, hashes.SHA256()))
        path.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()) + cert.public_bytes(serialization.Encoding.PEM))
        path.chmod(0o600)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(path)
    return context


def create_admin():
    from server import create_app
    from server.auth import EMAIL, make_user
    from server.common import ApiError
    from server.models import User, db
    with create_app().app_context():
        email = input("Email: ").strip().lower()
        if not EMAIL.match(email):
            sys.exit("This is not an email.")
        user = db.session.query(User).filter_by(email=email).first()
        if user:
            user.role = "admin"
            db.session.commit()
            print("This account is an admin now.")
            return
        password = getpass.getpass("Password (8 characters or more): ")
        if len(password) < 8:
            sys.exit("The password is too short.")
        try:
            make_user(input("Name: ").strip() or "Admin", email, password, role="admin")
        except ApiError as e:
            sys.exit(f"Not created: {e.code}")
        print("Admin account created.")


def check_ai():
    from server import create_app
    from server.coach import CHAT
    from server.llm import AiError
    ai = create_app().extensions["ai"]
    if not ai.on:
        sys.exit("There is no key. Put GEMINI_API_KEY in .env")
    try:
        out = ai.json("You are a friendly gym coach. Answer in one short sentence of Egyptian Arabic.", [("me", "أبدأ التمرين بإيه؟")], CHAT)
    except AiError as e:
        sys.exit(f"The AI did not answer: {e}")
    print(f"The AI works. Models: {', '.join(ai.models)}\n{out.get('reply')}")


def main():
    sys.stdout.reconfigure(errors="replace")  # an old Windows console may not know Arabic letters
    from server.config import HOSTED, ROOT
    p = argparse.ArgumentParser(description="FitMate")
    p.add_argument("command", nargs="?", choices=["create-admin", "check-ai"])
    p.add_argument("--phone", action="store_true", help="https on the Wi-Fi, so the camera works on a phone")
    p.add_argument("--port", type=int, default=int(os.getenv("PORT", "8000")))
    p.add_argument("--host", default=os.getenv("HOST") or ("0.0.0.0" if HOSTED == "1" else "127.0.0.1"))
    a = p.parse_args()
    if a.command == "create-admin":
        return create_admin()
    if a.command == "check-ai":
        return check_ai()
    from server import create_app
    app = create_app()
    ai = app.extensions["ai"]
    problem = ai.key_problem() if ai.on else ""
    print("\n  FitMate v2")
    print(f"  Coach AI: {f'NOT WORKING, {problem}. Rules are used until it is fixed' if problem else f'Gemini ({ai.models[0]})' if ai.on else 'off, rules only. Put GEMINI_API_KEY in .env to turn it on'}")
    if a.phone:
        from werkzeug.serving import make_server
        folder = ROOT / "instance"
        folder.mkdir(exist_ok=True)
        address = lan_address()
        print(f"  On this computer: https://localhost:{a.port}\n  On your phone:    https://{address}:{a.port}   (same Wi-Fi)")
        print("  The browser warns about the certificate because this computer made it. Android: Advanced, then Proceed. iPhone: Show Details, then visit this website.\n  Ctrl+C stops it.\n", flush=True)
        try:
            make_server("0.0.0.0", a.port, app, threaded=True, ssl_context=certificate(folder, address)).serve_forever()
        except KeyboardInterrupt:
            pass
        return None
    from waitress import serve
    print(f"  Open http://{'localhost' if a.host in ('127.0.0.1', '0.0.0.0') else a.host}:{a.port}\n  Ctrl+C stops it.\n", flush=True)
    serve(app, host=a.host, port=a.port, threads=8)
    return None


if __name__ == "__main__":
    try:
        main()
    except OSError as e:
        if e.errno not in (errno.EADDRINUSE, errno.EACCES, 10048, 10013):  # the last two are Windows
            raise
        sys.exit("  This port is in use. FitMate may already be running: close the other window, or add --port 8001")
