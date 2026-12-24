"""Runs `npm run create-admin` in a Windows pseudo terminal with a throwaway database and a random password."""
import os
import re
import secrets
import subprocess
import tempfile
import threading
import time

from winpty import PtyProcess

password = "Aa1" + secrets.token_hex(8)
db_file = os.path.join(tempfile.mkdtemp(), "food.db")
env = dict(os.environ, DB_FILE=db_file)
terminal = PtyProcess.spawn("cmd /c npm run create-admin", env=env, dimensions=(40, 120))
output = ""


def read():
    global output
    while True:
        try:
            output += terminal.read(4096)
        except EOFError:
            return


threading.Thread(target=read, daemon=True).start()


def screen():
    return re.sub(r"\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b\[[0-9;?]*[ -/]*[@-~]", "", output)


position = 0


def expect(text):
    global position
    end = time.time() + 30
    while time.time() < end:
        found = screen().find(text, position)
        if found >= 0:
            position = found + len(text)
            time.sleep(0.5)
            return
        time.sleep(0.1)
    raise SystemExit(f"Did not see {text!r}. Screen:\n{screen()}")


def say(text):
    terminal.write(text + "\r")


expect("Админы имэйл:")
say("owner@example.com")
expect("Нэр:")
say("Owner")
expect("Нууц үг (бичихэд харагдахгүй):")
say("weak")
expect("байх ёстой")
expect("Нууц үг (бичихэд харагдахгүй):")
say(password)
expect("Нууц үгээ давтана уу:")
say(password)
expect("Бэлэн.")

if password in screen() or password in output:
    raise SystemExit("The password was shown on the screen")

check = """
import { openDatabase } from './db.js';
import { verifyPassword } from './auth.js';
const user = await openDatabase(process.env.DB_FILE).findUser('owner@example.com');
if (user?.role !== 'admin' || !await verifyPassword(process.env.CHECK_PASSWORD, user.passwordHash)) process.exit(1);
"""
subprocess.run(["node", "--input-type=module", "-e", check], env=dict(env, CHECK_PASSWORD=password), check=True)
print(screen().strip())
print("OK: admin created, password hidden, password works")
