@echo off
setlocal
cd /d "%~dp0"
echo Local LiDAR - nuScenes / CenterPoint + PointPillars
echo Requires Python 3.12. Setup downloads packages and missing public weights.
py -3.12 -V >nul 2>nul
if errorlevel 1 (
 python Start_nuScenes.py
) else (
 py -3.12 Start_nuScenes.py
)
if errorlevel 1 echo Setup or inference stopped. Check the error above.
pause
