param(
    [string]$Target = "",
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

function Resolve-ProfileDir([string]$InputPath) {
    $p = $InputPath.Trim().Trim('"')
    if (-not $p) { return $null }
    if (-not (Test-Path -LiteralPath $p)) {
        throw "Path does not exist: $p"
    }
    $resolved = (Resolve-Path -LiteralPath $p).Path.TrimEnd('\')
    if ((Split-Path -Leaf $resolved) -ieq "themes") {
        return (Split-Path -Parent $resolved)
    }
    if (Test-Path -LiteralPath (Join-Path $resolved "profile")) {
        return (Join-Path $resolved "profile")
    }
    if ((Test-Path -LiteralPath (Join-Path $resolved "user-components-x64")) -or
        (Test-Path -LiteralPath (Join-Path $resolved "user-components")) -or
        (Test-Path -LiteralPath (Join-Path $resolved "themes"))) {
        return $resolved
    }
    if (Test-Path -LiteralPath (Join-Path $resolved "foobar2000.exe")) {
        if (Test-Path -LiteralPath (Join-Path $resolved "portable_mode_enabled")) {
            return (Join-Path $resolved "profile")
        }
        $std = Join-Path $env:APPDATA "foobar2000-v2"
        Write-Host "Detected standard foobar2000 installation; installing into user profile: $std" -ForegroundColor Cyan
        return $std
    }
    return $resolved
}

function Find-DefaultProfiles {
    $found = New-Object System.Collections.Generic.List[string]
    $std = Join-Path $env:APPDATA "foobar2000-v2"
    if (Test-Path -LiteralPath $std) {
        $found.Add($std)
    }
    $parent1 = Split-Path -Parent $PSScriptRoot
    if ($parent1 -and (Split-Path -Leaf $parent1) -ieq "themes") {
        $prof = Split-Path -Parent $parent1
        if ($prof -and -not $found.Contains($prof)) {
            $found.Insert(0, $prof)
        }
    }
    return $found
}

Write-Host ""
Write-Host "=== Zeotrope (foobar2000 v2 x64) Installer ===" -ForegroundColor Yellow
Write-Host ""

$sourceDir = (Resolve-Path -LiteralPath $PSScriptRoot).Path.TrimEnd('\')
$profileDir = $null

if ($Target) {
    $profileDir = Resolve-ProfileDir $Target
} else {
    $candidates = Find-DefaultProfiles
    if ($candidates.Count -eq 1) {
        Write-Host "Detected foobar2000 profile: $($candidates[0])"
        $ans = Read-Host "Install here? Press Enter to confirm, or paste another foobar2000 / profile path"
        if ([string]::IsNullOrWhiteSpace($ans)) {
            $profileDir = $candidates[0]
        } else {
            $profileDir = Resolve-ProfileDir $ans
        }
    } elseif ($candidates.Count -gt 1) {
        Write-Host "Detected multiple foobar2000 profiles:"
        for ($i = 0; $i -lt $candidates.Count; $i++) {
            Write-Host "  [$($i + 1)] $($candidates[$i])"
        }
        $ans = Read-Host "Enter number (1-$($candidates.Count)) or paste another foobar2000 / profile path"
        $num = 0
        if ([int]::TryParse($ans, [ref]$num) -and $num -ge 1 -and $num -le $candidates.Count) {
            $profileDir = $candidates[$num - 1]
        } else {
            $profileDir = Resolve-ProfileDir $ans
        }
    } else {
        $ans = Read-Host "Paste your foobar2000 folder (portable) or %APPDATA%\foobar2000-v2 path"
        $profileDir = Resolve-ProfileDir $ans
    }
}

if (-not $profileDir) {
    throw "No target profile path selected."
}

$destDir = Join-Path (Join-Path $profileDir "themes") "Zeotrope"
Write-Host ""
Write-Host "Source : $sourceDir"
Write-Host "Target : $destDir"

$sameDir = $false
if (Test-Path -LiteralPath $destDir) {
    $resolvedDest = (Resolve-Path -LiteralPath $destDir).Path.TrimEnd('\')
    if ($resolvedDest -ieq $sourceDir) {
        $sameDir = $true
    }
}

$itemsToCopy = @(
    "main.js",
    "theme.js",
    "library.js",
    "waveform.js",
    "ui_sidebar.js",
    "ui_playlist.js",
    "ui_player.js",
    "ui_zoetrope.js",
    "ui_menu.js",
    "Zeotrope.fcl",
    "LICENSE",
    "README.md",
    "README.zh-CN.md"
)

if ($sameDir) {
    Write-Host "[OK] Theme is already inside themes\Zeotrope. Skipping file copy." -ForegroundColor Green
} elseif ($DryRun) {
    Write-Host "[DRY-RUN] Would create directory: $destDir" -ForegroundColor Cyan
    foreach ($name in $itemsToCopy) {
        if (Test-Path -LiteralPath (Join-Path $sourceDir $name)) {
            Write-Host "[DRY-RUN] Would copy: $name"
        }
    }
    if (Test-Path -LiteralPath (Join-Path $sourceDir "screenshots")) {
        Write-Host "[DRY-RUN] Would copy directory: screenshots"
    }
} else {
    New-Item -ItemType Directory -Path $destDir -Force | Out-Null
    foreach ($name in $itemsToCopy) {
        $src = Join-Path $sourceDir $name
        if (Test-Path -LiteralPath $src) {
            Copy-Item -LiteralPath $src -Destination (Join-Path $destDir $name) -Force
        }
    }
    $shotSrc = Join-Path $sourceDir "screenshots"
    if (Test-Path -LiteralPath $shotSrc) {
        Copy-Item -LiteralPath $shotSrc -Destination $destDir -Recurse -Force
    }
    Write-Host "[OK] Installed theme files into $destDir" -ForegroundColor Green
}

# Check required components in profile
Write-Host ""
Write-Host "Checking components..." -ForegroundColor Yellow
$compRoots = @(
    (Join-Path $profileDir "user-components-x64"),
    (Join-Path $profileDir "user-components")
)

$hasJSplitterX64 = $false
$hasJSplitterX86 = $false
$hasColumnsUI = $false

foreach ($root in $compRoots) {
    if (-not (Test-Path -LiteralPath $root)) { continue }
    $isX64 = $root.EndsWith("user-components-x64", [System.StringComparison]::OrdinalIgnoreCase)
    if (Test-Path -LiteralPath (Join-Path $root "foo_uie_jsplitter")) {
        if ($isX64) { $hasJSplitterX64 = $true } else { $hasJSplitterX86 = $true }
    }
    if (Test-Path -LiteralPath (Join-Path $root "foo_ui_columns")) {
        $hasColumnsUI = $true
    }
}

if ($hasJSplitterX64) {
    Write-Host "[OK] Found foo_uie_jsplitter (x64). Ensure version is v4.4+." -ForegroundColor Green
} elseif ($hasJSplitterX86) {
    Write-Host "[WARN] Found foo_uie_jsplitter in 32-bit folder. Zeotrope requires foobar2000 v2 (x64) + JSplitter v4.4+." -ForegroundColor Yellow
    Write-Host "       Download: https://github.com/LUR-2022/JSplitter/releases"
} else {
    Write-Host "[MISSING] foo_uie_jsplitter not found in profile." -ForegroundColor Red
    Write-Host "          Install v4.4+: https://github.com/LUR-2022/JSplitter/releases"
}

if ($hasColumnsUI) {
    Write-Host "[OK] Found foo_ui_columns (ready for 1-click Zeotrope.fcl import)." -ForegroundColor Green
} else {
    Write-Host "[WARN] foo_ui_columns not found." -ForegroundColor Yellow
    Write-Host "       Install it to import Zeotrope.fcl: https://yuo.be/columns-ui"
    Write-Host "       (Or load main.js manually in Default UI.)"
}

Write-Host ""
Write-Host "Next step in foobar2000:" -ForegroundColor Cyan
Write-Host "  1. Ctrl+P -> Display -> Columns UI -> Main -> Import..."
Write-Host "  2. Select: $(Join-Path $destDir 'Zeotrope.fcl')"
Write-Host ""
