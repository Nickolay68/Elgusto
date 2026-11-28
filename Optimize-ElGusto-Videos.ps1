$ErrorActionPreference = "Stop"

$root = $PSScriptRoot
$src = Join-Path $root "MEDIA_ORIGINALS"
$dst = Join-Path $root "MEDIA_OPTIMIZED"
$ff = "C:\Users\Nick\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.1-essentials_build\bin\ffmpeg.exe"

if (!(Test-Path $src)) { throw "MEDIA_ORIGINALS not found" }
if (!(Test-Path $ff)) { throw "FFmpeg not found" }

New-Item -ItemType Directory -Path $dst -Force | Out-Null

$ext = @(".mp4", ".mov", ".webm", ".avi", ".m4v", ".mkv")
$files = @(Get-ChildItem $src -Recurse -File | Where-Object {
    $ext -contains $_.Extension.ToLowerInvariant()
})

$report = @()
$i = 0

foreach ($f in $files) {
    $i++
    Write-Host "[$i/$($files.Count)] $($f.Name)"

    $rel = $f.FullName.Substring($src.Length).TrimStart('\')
    $folder = Split-Path $rel -Parent
    $name = [IO.Path]::GetFileNameWithoutExtension($f.Name)

    if ($f.Extension.ToLowerInvariant() -ne ".mp4") {
        $name += "_converted"
    }

    $outFolder = Join-Path $dst $folder
    New-Item -ItemType Directory -Path $outFolder -Force | Out-Null
    $out = Join-Path $outFolder ($name + ".mp4")

    if (Test-Path $out) {
        Write-Host "Skipped: output already exists"
        continue
    }

    $status = "Error"
    $size = ""

    try {
        $args = @(
            "-hide_banner", "-loglevel", "error", "-y",
            "-i", $f.FullName,
            "-map", "0:v:0", "-map", "0:a?",
            "-vf", "scale='trunc(min(1920,iw)/2)*2':'trunc(min(1080,ih)/2)*2':force_original_aspect_ratio=decrease",
            "-c:v", "libx264", "-preset", "medium",
            "-crf", "24", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k",
            "-movflags", "+faststart", $out
        )

        & $ff @args

        if ($LASTEXITCODE -ne 0 -or !(Test-Path $out)) {
            throw "Encoding failed"
        }

        $result = Get-Item $out

        if ($result.Length -ge $f.Length) {
            Remove-Item $out -Force
            $p = [array]::IndexOf($args, "-crf") + 1
            $args[$p] = "27"
            & $ff @args

            if ($LASTEXITCODE -ne 0 -or !(Test-Path $out)) {
                throw "Retry failed"
            }

            $result = Get-Item $out
        }

        $size = [math]::Round($result.Length / 1MB, 2)
        $status = "Done"
        Write-Host "Output size: $size MB"
    }
    catch {
        $status = $_.Exception.Message
        Write-Host "ERROR: $status"
    }

    $report += [PSCustomObject]@{
        Source = $rel
        Output = $out
        OriginalMB = [math]::Round($f.Length / 1MB, 2)
        ResultMB = $size
        Status = $status
    }
}

$report | Export-Csv (Join-Path $dst "video-optimization-report.csv") -NoTypeInformation -Encoding UTF8

Write-Host ""
Write-Host "Finished. Original files were not modified."
Write-Host "Report saved in MEDIA_OPTIMIZED."