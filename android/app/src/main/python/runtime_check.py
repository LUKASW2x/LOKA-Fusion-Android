import platform
import sys

def run():
    return (
        "Python: " + sys.version.split()[0]
        + "\nArchitecture: " + platform.machine()
        + "\nChaquopy runtime: OK"
    )
