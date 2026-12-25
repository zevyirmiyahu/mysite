#!/bin/sh
set -eu
cd "$(dirname "$0")"
g++ -std=c++17 -O3 -fopenmp -march=native -ffast-math -Wall -Wextra bake.cpp -l:libembree4.so.4 -o bake
