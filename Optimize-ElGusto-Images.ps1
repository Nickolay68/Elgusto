# El Gusto: пакетная оптимизация фотографий в WebP
# Оригиналы в MEDIA_ORIGINALS не изменяются.
# Результаты: MEDIA_OPTIMIZED\<сезон>\<имя>.webp
# Отчёт: MEDIA_OPTIMIZED\image-optimization-report.csv

$ErrorActionPreference = "Stop"

$projectRoot = $PSScriptRoot
$sourceRoot  = Join-Path $projectRoot "MEDIA_ORIGINALS"
$outputRoot  = Join-Path $projectRoot "MEDIA_OPTIMIZED"
$reportPath  = Join-Path $outputRoot "image-optimization-report.csv"

# Найти FFmpeg: сначала в PATH, затем в стандартной папке WinGet.
$ffmpegCommand = Get-Command "ffmpeg.exe" -ErrorAction SilentlyContinue
if ($ffmpegCommand) {
    $ffmpeg = $ffmpegCommand.Source
} else {
    $wingetPackages = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages"
    $ffmpegMatch = Get-ChildItem $wingetPackages -Directory -Filter "Gyan.FFmpeg.Essentials*" -ErrorAction SilentlyContinue |
        ForEach-Object {
            Get-ChildItem $_.FullName -Filter "ffmpeg.exe" -Recurse -File -ErrorAction SilentlyContinue
        } |
        Select-Object -First 1

    if ($ffmpegMatch) {
        $ffmpeg = $ffmpegMatch.FullName
    } else {
        throw "FFmpeg не найден. Проверь установку FFmpeg и повтори запуск."
    }
}

if (-not (Test-Path $sourceRoot)) {
    throw "Не найдена папка исходников: $sourceRoot`nСценарий должен лежать в корне ElGusto_WORKING_BACKUP."
}

New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null

$imageExtensions = @(".jpg", ".jpeg", ".png", ".webp")
$files = @(Get-ChildItem $sourceRoot -Recurse -File |
    Where-Object { $imageExtensions -contains $_.Extension.ToLowerInvariant() })

if ($files.Count -eq 0) {
    Write-Host "В MEDIA_ORIGINALS не найдены фотографии JPG, JPEG, PNG или WebP." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "FFmpeg: $ffmpeg"
Write-Host "Найдено фотографий: $($files.Count)"
Write-Host "Исходники не изменяются."
Write-Host "Результаты: $outputRoot"
Write-Host ""

$report = New-Object System.Collections.Generic.List[object]
$counter = 0

foreach ($file in $files) {
    $counter++
    $relative = $file.FullName.Substring($sourceRoot.Length).TrimStart('\')
    $relativeDirectory = Split-Path $relative -Parent
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($file.Name)

    $destinationDirectory = if ([string]::IsNullOrWhiteSpace($relativeDirectory)) {
        $outputRoot
    } else {
        Join-Path $outputRoot $relativeDirectory
    }

    New-Item -ItemType Directory -Path $destinationDirectory -Force | Out-Null
    $destination = Join-Path $destinationDirectory ($baseName + ".webp")

    if (Test-Path $destination) {
        Write-Host "[$counter/$($files.Count)] Пропуск (результат уже существует): $relative" -ForegroundColor Yellow
        $report.Add([PSCustomObject]@{
            Source = $relative
            Destination = $destination.Substring($outputRoot.Length).TrimStart('\')
            OriginalKB = [math]::Round($file.Length / 1KB, 1)
            OutputKB = [math]::Round((Get-Item $destination).Length / 1KB, 1)
            Status = "SKIPPED_EXISTING"
            Note = "Файл результата уже существует; не перезаписан"
        })
        continue
    }

    $bestTemp = $null
    $bestSize = [long]::MaxValue
    $success = $false
    $note = ""

    foreach ($maxDimension in @(1920, 1600, 1280, 1024)) {
        foreach ($quality in @(85, 80, 75, 70, 65, 60, 55, 50)) {
            $tempPath = Join-Path $destinationDirectory (".elgusto_tmp_" + [guid]::NewGuid().ToString("N") + ".webp")
            $scaleFilter = "scale=w='min($maxDimension,iw)':h='min($maxDimension,ih)':force_original_aspect_ratio=decrease"
            $ffmpegArgs = @(
                "-hide_banner", "-loglevel", "error", "-y",
                "-i", $file.FullName,
                "-map", "0:v:0", "-frames:v", "1",
                "-vf", $scaleFilter,
                "-c:v", "libwebp",
                "-quality", "$quality",
                "-compression_level", "6",
                $tempPath
            )

            & $ffmpeg @ffmpegArgs 2>$null | Out-Null
            $exitCode = $LASTEXITCODE

            if ($exitCode -eq 0 -and (Test-Path $tempPath)) {
                $candidateSize = (Get-Item $tempPath).Length

                if ($candidateSize -le 500KB) {
                    if ($bestTemp -and (Test-Path $bestTemp)) {
                        Remove-Item $bestTemp -Force -ErrorAction SilentlyContinue
                    }
                    $bestTemp = $tempPath
                    $bestSize = $candidateSize
                    $success = $true
                    $note = "Целевой размер достигнут"
                    break
                } elseif ($candidateSize -le 1MB -and $candidateSize -lt $bestSize) {
                    if ($bestTemp -and (Test-Path $bestTemp)) {
                        Remove-Item $bestTemp -Force -ErrorAction SilentlyContinue
                    }
                    $bestTemp = $tempPath
                    $bestSize = $candidateSize
                } else {
                    Remove-Item $tempPath -Force -ErrorAction SilentlyContinue
                }
            } else {
                Remove-Item $tempPath -Force -ErrorAction SilentlyContinue
            }
        }

        if ($success) { break }
    }

    if ($bestTemp -and (Test-Path $bestTemp)) {
        Move-Item -LiteralPath $bestTemp -Destination $destination
        $outputBytes = (Get-Item $destination).Length
        $status = if ($outputBytes -le 500KB) { "OK_TARGET" } else { "OK_UNDER_1MB" }
        if ($outputBytes -gt 500KB) {
            $note = "Получилось меньше 1 МБ, но больше целевых 500 КБ"
        }
        $savedPercent = if ($file.Length -gt 0) {
            [math]::Round((1 - ($outputBytes / [double]$file.Length)) * 100, 1)
        } else { 0 }

        Write-Host ("[{0}/{1}] {2} -> {3} КБ ({4}% экономии)" -f $counter, $files.Count, $relative, [math]::Round($outputBytes / 1KB, 1), $savedPercent) -ForegroundColor Green

        $report.Add([PSCustomObject]@{
            Source = $relative
            Destination = $destination.Substring($outputRoot.Length).TrimStart('\')
            OriginalKB = [math]::Round($file.Length / 1KB, 1)
            OutputKB = [math]::Round($outputBytes / 1KB, 1)
            Status = $status
            Note = $note
        })
    } else {
        Write-Host "[$counter/$($files.Count)] ОШИБКА: $relative — не удалось получить WebP до 1 МБ." -ForegroundColor Red
        $report.Add([PSCustomObject]@{
            Source = $relative
            Destination = ""
            OriginalKB = [math]::Round($file.Length / 1KB, 1)
            OutputKB = ""
            Status = "FAILED"
            Note = "Оригинал сохранён; проверь формат или файл вручную"
        })
    }
}

$report | Export-Csv -LiteralPath $reportPath -NoTypeInformation -Encoding UTF8

$successful = @($report | Where-Object { $_.Status -like "OK_*" })
$failed = @($report | Where-Object { $_.Status -eq "FAILED" })
$skipped = @($report | Where-Object { $_.Status -eq "SKIPPED_EXISTING" })
$originalTotal = ($files | Measure-Object Length -Sum).Sum
$outputTotal = 0
foreach ($item in $successful) {
    $outputTotal += [double]$item.OutputKB * 1KB
}
$originalMB = [math]::Round($originalTotal / 1MB, 2)
$outputMB = [math]::Round($outputTotal / 1MB, 2)

Write-Host ""
Write-Host "===== ИТОГ =====" -ForegroundColor Cyan
Write-Host "Всего исходных фотографий: $($files.Count)"
Write-Host "Успешно обработано в этом запуске: $($successful.Count)"
Write-Host "Пропущено (результат уже был): $($skipped.Count)"
Write-Host "Ошибок: $($failed.Count)"
Write-Host "Объём исходников: $originalMB МБ"
Write-Host "Объём новых результатов в этом запуске: $outputMB МБ"
Write-Host "Отчёт: $reportPath"
Write-Host ""
Write-Host "Оригиналы в MEDIA_ORIGINALS не изменялись."
Write-Host "Проверь несколько изображений перед использованием на сайте."
