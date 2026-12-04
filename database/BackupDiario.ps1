<#
.SYNOPSIS
    Respaldo diario automatico de SoporteTecnicoDB (SQL Server Express).

.DESCRIPTION
    Genera un archivo .bak con la fecha en el nombre, en la carpeta indicada,
    y elimina respaldos con mas de $DiasRetencion dias.
    Pensado para ejecutarse desde el Programador de tareas de Windows.

.NOTES
    Registro de la tarea diaria (ejecutar UNA sola vez en PowerShell como Administrador):

    schtasks /Create /TN "Backup SoporteTecnicoDB" /SC DAILY /ST 20:00 `
        /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"C:\ruta\database\BackupDiario.ps1\""

    Prueba manual:
    powershell -NoProfile -ExecutionPolicy Bypass -File .\BackupDiario.ps1
#>

param(
    [string]$ServerInstance = "localhost\SQLEXPRESS",
    [string]$Database       = "SoporteTecnicoDB",
    # Vacio = usar la carpeta de respaldos predeterminada de la instancia
    # (la unica con permisos de escritura garantizados para el servicio SQL Server).
    [string]$CarpetaBackup  = "",
    [int]$DiasRetencion     = 30
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($CarpetaBackup)) {
    $rutaDefault = (sqlcmd -S $ServerInstance -E -C -b -h -1 -W -Q "SET NOCOUNT ON; SELECT CAST(SERVERPROPERTY('InstanceDefaultBackupPath') AS NVARCHAR(500));")
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($rutaDefault)) {
        throw "No se pudo obtener la carpeta de respaldos predeterminada. Indique -CarpetaBackup manualmente."
    }
    $CarpetaBackup = ($rutaDefault | Out-String).Trim()
}

try {
    if (-not (Test-Path $CarpetaBackup)) {
        New-Item -ItemType Directory -Path $CarpetaBackup | Out-Null
    }
} catch {
    Write-Warning "No se pudo verificar/crear la carpeta $CarpetaBackup; se intentara el respaldo igualmente."
}

$fecha    = Get-Date -Format "yyyyMMdd_HHmmss"
$archivo  = Join-Path $CarpetaBackup "${Database}_$fecha.bak"
$archivoSql = $archivo -replace "'", "''"

$sql = @"
BACKUP DATABASE [$Database]
TO DISK = N'$archivoSql'
WITH INIT, CHECKSUM, STATS = 10;
"@

Write-Host "Respaldando $Database -> $archivo"
sqlcmd -S $ServerInstance -E -C -b -Q $sql
if ($LASTEXITCODE -ne 0) { throw "sqlcmd fallo con codigo $LASTEXITCODE" }

# Verificar integridad del respaldo recien generado
sqlcmd -S $ServerInstance -E -C -b -Q "RESTORE VERIFYONLY FROM DISK = N'$archivoSql' WITH CHECKSUM;" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "El respaldo generado no paso la verificacion." }

# Eliminar respaldos antiguos (mejor esfuerzo: la carpeta predeterminada de la
# instancia puede no ser legible para el usuario actual).
try {
    Get-ChildItem -Path $CarpetaBackup -Filter "$Database`_*.bak" |
        Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$DiasRetencion) } |
        ForEach-Object {
            Write-Host "Eliminando respaldo antiguo: $($_.Name)"
            Remove-Item $_.FullName -Force
        }
} catch {
    Write-Warning "No se pudo limpiar respaldos antiguos en $CarpetaBackup (permisos). Eliminelos manualmente si es necesario."
}

Write-Host "Respaldo completado correctamente: $archivo"
