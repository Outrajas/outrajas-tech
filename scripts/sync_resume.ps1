<#
.SYNOPSIS
  Copies your updated resume PDF into this portfolio repo, refreshes resume metadata,
  and commits + pushes so https://outrajas.tech/resume.html updates automatically.

.EXAMPLE
  .\scripts\sync_resume.ps1
  .\scripts\sync_resume.ps1 -Source "C:\path\to\my_new_resume.pdf"
#>
param(
  [string]$Source = "C:\Users\ojasa\Downloads\majdoori\ojas_apratim.pdf",
  [switch]$NoPush
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$Dest = Join-Path $RepoRoot "resume.pdf"

if (-not (Test-Path $Source)) {
  throw "Source resume PDF not found: $Source"
}

$srcHash = (Get-FileHash $Source -Algorithm SHA256).Hash
$dstHash = if (Test-Path $Dest) { (Get-FileHash $Dest -Algorithm SHA256).Hash } else { "" }

if ($srcHash -eq $dstHash) {
  Write-Host "resume.pdf is already identical to $Source (SHA256 matches). Nothing to update." -ForegroundColor Green
  exit 0
}

Copy-Item -Path $Source -Destination $Dest -Force
Write-Host "Copied updated resume to $Dest" -ForegroundColor Cyan

$pythonCmd = if (Get-Command python -ErrorAction SilentlyContinue) { "python" } else { "py" }
& $pythonCmd (Join-Path $PSScriptRoot "sync_github_activity.py")

git -C $RepoRoot add resume.pdf data/resume_meta.json
$staged = git -C $RepoRoot diff --cached --name-only
if (-not $staged) {
  Write-Host "No staged resume changes found." -ForegroundColor Yellow
  exit 0
}

$dateStr = Get-Date -Format "yyyy-MM-dd"
git -C $RepoRoot commit -m "chore: update resume.pdf ($dateStr)"

if (-not $NoPush) {
  git -C $RepoRoot push origin main
  Write-Host "Pushed! GitHub Pages will update https://outrajas.tech/resume.html in ~1 minute." -ForegroundColor Green
} else {
  Write-Host "Committed locally (-NoPush set). Run git push origin main when ready." -ForegroundColor Yellow
}
