"""Run against the installed starter on a booted test device. Reads accessibility data only."""
import argparse
import json
import re
import subprocess
import time
import xml.etree.ElementTree as ET

parser = argparse.ArgumentParser()
device = parser.add_mutually_exclusive_group(required=True)
device.add_argument("--android", metavar="ADB_SERIAL")
device.add_argument("--ios", metavar="SIMULATOR_UDID")
parser.add_argument("--companion", help="idb socket for the selected iOS simulator")
args = parser.parse_args()
app = "dev.onyxia.octaneshared"


def run(*command):
    return subprocess.check_output(command, text=True, timeout=20)


if args.android:
    adb = ["adb", "-s", args.android]
    run(*adb, "shell", "am", "start", "-W", "-S", "-n", app + "/dev.peach.core.PeachActivity")

    def read():
        data = run(*adb, "exec-out", "uiautomator", "dump", "/dev/tty")
        if "</hierarchy>" not in data:
            return {}
        root = ET.fromstring(data.split("</hierarchy>")[0] + "</hierarchy>")
        nodes = {}
        for node in root.iter("node"):
            if node.get("package") != app:
                continue
            name = node.get("content-desc") or node.get("text")
            left, top, right, bottom = map(int, re.findall(r"-?\d+", node.get("bounds")))
            nodes.setdefault(name, ((left + right) // 2, (top + bottom) // 2))
        return nodes

    def key(code):
        time.sleep(0.5)
        run(*adb, "shell", "input", "keyevent", "KEYCODE_" + code)

    def tap(x, y):
        run(*adb, "shell", "input", "tap", str(x), str(y))

else:
    if not args.companion:
        parser.error("--ios requires --companion")
    idb = ["idb", "--companion", args.companion, "ui"]
    run("xcrun", "simctl", "launch", "--terminate-running-process", args.ios, app)

    def read():
        nodes = {}
        for node in json.loads(run(*idb, "describe-all")):
            frame = node["frame"]
            nodes[node.get("AXLabel")] = (int(frame["x"] + frame["width"] / 2),
                                          int(frame["y"] + frame["height"] / 2))
        return nodes

    def tap(x, y):
        run(*idb, "tap", str(x), str(y))


def wait(label):
    for _ in range(5):
        time.sleep(0.4)
        nodes = read()
        if label in nodes:
            return nodes
    raise AssertionError("Expected " + label)


def press(label):
    tap(*wait(label)[label])


home = wait("0 of 2 enabled")
tap(*home["Alerts"])
press("Daily digest")
wait("2 of 2 enabled")
if args.ios:
    # UIKit exposes button text relative to its parent. Use the starter's
    # fixed 48pt action rows below the More examples heading.
    x, y = home["More examples"]
    tap(x, y + 170)
else:
    press("04 / Choices")
choices = wait("Day / Email / 0 topics")
tap(*choices["Period, Year"])
wait("Day / Email / 0 topics")
if args.android:
    tap(*choices["Period, Day"])
    key("DPAD_RIGHT")
else:
    tap(*choices["Period, Week"])
wait("Week / Email / 0 topics")
tap(*choices["Delivery, SMS"])
wait("Week / SMS / 0 topics")
if args.android:
    key("TAB")
    key("SPACE")
else:
    tap(*choices["Topics, News"])
wait("Week / SMS / 1 topic")
tap(*choices["Topics, Events"])
wait("Week / SMS / 2 topics")
tap(*choices["Reset topics"])
wait("Week / SMS / 0 topics")
tap(*choices["Back"])
wait("Component showcase")
print("Verified native switch, checkbox, radio, segments, multiselect, reset and navigation")


def swipe(x, y, dx, dy):
    start_end = list(map(str, (x, y, x + dx, y + dy)))
    if args.android:
        run(*adb, "shell", "input", "swipe", *start_end, "400")
    else:
        run(*idb, "swipe", *start_end, "--duration", "0.4")
    time.sleep(1)


if args.ios:
    x, y = wait("More examples")["More examples"]
    tap(x, y + 230)
else:
    press("05 / Motion and lists")
motion = wait("Ready / Row 1")
x, y = motion["Tap or drag"]
if args.ios:
    x = 200  # The text frame is relative to the centered card.
tap(x, y)
wait("Tapped / Row 1")
swipe(x, y, 210 if args.android else 80, 0)
before = wait("Returned / Row 1")
x, y = before["Station 4"]
distance = y - before["Station 1"][1]
swipe(x, y, 0, -distance)
after = read()
if args.ios:
    # UIKit may still be decelerating after the swipe. Wait for a stable
    # row position before comparing the two independent scroll offsets.
    for _ in range(6):
        time.sleep(0.35)
        latest = read()
        stable = any(name and name.startswith("Station ") and latest.get(name) == pos
                     for name, pos in after.items())
        after = latest
        if stable:
            break
    else:
        raise AssertionError("Station list did not settle")
status = next(label for label in after if label and label.startswith("Returned / Row "))
row = int(status.split()[-1])
assert row > 1 and f"Station {row + 1}" in after
assert sum(label.startswith("Station ") for label in after if label) <= 11
assert before["Tap or drag"] == after["Tap or drag"]
x, y = after["Line 3"]
swipe(x, y, 0, -distance)
outer = wait(status)
assert outer["Line 3"][1] < y
print("Verified tap, drag, animated return, virtual rows and independent scrolling")
press("Back")
home = wait("Component showcase")
if args.ios:
    x, y = home["More examples"]
    tap(x, y + 290)
else:
    press("06 / Gallery")
gallery = wait("Image ready")
assert "Favorite" in gallery and "Divider sample" in gallery
tap(*gallery["Open dialog"])
dialog = wait("A centered dialog")
if args.android:
    key("BACK")
else:
    tap(*dialog["Close"])
press("Open sheet")
sheet = wait("A bottom sheet")
assert sheet["Close"][1] > dialog["Close"][1]
tap(*sheet["Close"])
press("Back")
wait("Component showcase")
print("Verified image loading, icon label, dialog and bottom sheet dismissal")
home = wait("Component showcase")
if args.ios:
    x, y = home["More examples"]
    tap(x, y + 350)
else:
    press("07 / Media")
press("Check permissions")
for _ in range(5):
    time.sleep(0.5)
    if any(re.fullmatch(r"Camera (granted|denied|undetermined) / Mic (granted|denied|undetermined) / idle",
                        label or "") for label in read()):
        break
else:
    raise AssertionError("Unable to read media permissions and recorder state")
press("Haptic selection")
wait("Selection sent")
press("Back")
wait("Component showcase")
print("Verified camera and microphone permission reads, recorder status and haptic dispatch")
