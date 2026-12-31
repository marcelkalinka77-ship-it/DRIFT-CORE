@echo off
title DRIFT CORE - serwer (port 10000)
cd /d "%~dp0"
set PORT=10000
set HOST=127.0.0.1
set "DZ_DATA=%APPDATA%\DRIFT_CORE\data"
if not exist "%DZ_DATA%" mkdir "%DZ_DATA%"
if not exist "%DZ_DATA%\gracze.json" if exist "data\gracze.json" copy /y "data\gracze.json" "%DZ_DATA%\gracze.json" >nul
if not exist "%DZ_DATA%\sesje.json" if exist "data\sesje.json" copy /y "data\sesje.json" "%DZ_DATA%\sesje.json" >nul
if not exist "%DZ_DATA%\odwiedziny.json" if exist "data\odwiedziny.json" copy /y "data\odwiedziny.json" "%DZ_DATA%\odwiedziny.json" >nul

REM Sprawdz, czy DRIFT CORE juz dziala na porcie 10000.
powershell -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:10000/api/ping' -TimeoutSec 2; if($r.StatusCode -eq 200){exit 0}else{exit 1} } catch { $c=New-Object Net.Sockets.TcpClient; try { $a=$c.BeginConnect('127.0.0.1',10000,$null,$null); if($a.AsyncWaitHandle.WaitOne(700)){ $c.EndConnect($a); exit 2 } else { exit 1 } } catch { exit 1 } finally { $c.Close() } }"
if "%ERRORLEVEL%"=="0" (
  echo DRIFT CORE juz dziala na porcie 10000.
  echo Otwieram istniejaca gre - nie uruchamiam drugiego serwera.
  start "" "http://localhost:10000/"
  timeout /t 2 >nul
  exit /b 0
)
if "%ERRORLEVEL%"=="2" (
  echo.
  echo PORT 10000 JEST ZAJETY przez inny program, a nie DRIFT CORE.
  echo Zamknij program korzystajacy z portu 10000 albo zmien port gry.
  echo Serwer nie zostal uruchomiony.
  pause
  exit /b 1
)

if not exist "runtime\node.exe" (
  echo Brakuje pliku runtime\node.exe. Rozpakuj cale archiwum ZIP i sprobuj ponownie.
  pause
  exit /b 1
)
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 60;$i++){try{[void](Invoke-WebRequest -UseBasicParsing 'http://localhost:10000/api/ping' -TimeoutSec 1);break}catch{Start-Sleep -Milliseconds 250}};$u='http://localhost:10000/';$p86=[Environment]::GetEnvironmentVariable('ProgramFiles(x86)');$e=@(($env:ProgramFiles+'\Google\Chrome\Application\chrome.exe'),($p86+'\Google\Chrome\Application\chrome.exe'),($env:LOCALAPPDATA+'\Google\Chrome\Application\chrome.exe'),($p86+'\Microsoft\Edge\Application\msedge.exe'),($env:ProgramFiles+'\Microsoft\Edge\Application\msedge.exe'))|Where-Object{Test-Path $_}|Select-Object -First 1;if($e){$q=[char]34;Start-Process $e -ArgumentList ('--app='+$u),($q+'--user-data-dir='+$env:LOCALAPPDATA+'\DriftCore'+$q),'--no-first-run','--start-maximized','--ignore-gpu-blocklist','--enable-gpu-rasterization','--force_high_performance_gpu'}else{Start-Process $u}"
"runtime\node.exe" "server\server.js"
echo.
echo Proces serwera zakonczyl dzialanie.
pause
