import subprocess

MATTERGEN_PROJECT_ROOT = "/home/cpad/mattergen"
PYTHON_PATH ="/home/cpad/mattergen/mattergen_env/bin/python"

def generate_materials():
    """
    Runs MatterGen generation exactly like manual command
    and returns path to generated CIF zip
    """

    cmd = [
        "python",
        "mattergen/scripts/generate.py",
        "outputs",
        "--pretrained_name",
        "mattergen_base"
    ]

    subprocess.run(cmd, cwd=MATTERGEN_PROJECT_ROOT, check=True)

    return "/home/cpad/mattergen/outputs/generated_crystals_cif.zip"
