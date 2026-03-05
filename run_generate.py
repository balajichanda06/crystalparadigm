"""
Wrapper to call mattergen.scripts.generate.main() directly,
bypassing the `fire` CLI parser which misparsed list args.
Usage:
    python run_generate.py <output_path> --pretrained_name <name> [options]
All args are passed as Python kwargs to main(), so no CLI parsing issues.
"""
import sys
import json


def parse_args(argv):
    kwargs = {}
    i = 1
    if i < len(argv) and not argv[i].startswith("--"):
        kwargs["output_path"] = argv[i]
        i += 1
    while i < len(argv):
        if argv[i].startswith("--"):
            key = argv[i][2:].replace("-", "_")
            if "=" in key:
                k, v = key.split("=", 1)
                kwargs[k] = _coerce(v)
                i += 1
            elif i + 1 < len(argv) and not argv[i + 1].startswith("--"):
                v = argv[i + 1]
                kwargs[key] = _coerce(v)
                i += 2
            else:
                kwargs[key] = True
                i += 1
        else:
            i += 1
    return kwargs


def _coerce(v):
    """Try to parse as int, float, or JSON, else keep as string."""
    if v.lower() == "false":
        return False
    if v.lower() == "true":
        return True
    try:
        return int(v)
    except ValueError:
        pass
    try:
        return float(v)
    except ValueError:
        pass
    if v.startswith("{") or v.startswith("["):
        try:
            return json.loads(v.replace("'", '"'))
        except Exception:
            pass
    return v


if __name__ == "__main__":
    kwargs = parse_args(sys.argv)

    # Remove num_diffusion_steps — overriding sampler_partial.N crashes because
    # the trained model's discrete corruption schedule is fixed at N=1000.
    kwargs.pop("num_diffusion_steps", None)

    from mattergen.scripts.generate import main
    main(**kwargs)
