set -eu
cd "$(dirname "$0")"
blender -t 3 -b "$1/${2:-$1}.blend" --python-exit-code 1 -P export.py -- "$1"
OPENBLAS_NUM_THREADS=1 python3 prep.py "$1"
OMP_NUM_THREADS=7 ./bake/bake "$1/bakein" "$1/bakeout" "$1/shadow"
python3 pack.py "$1"
