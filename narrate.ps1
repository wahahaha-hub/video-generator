# Regenerate the sample soundtracks with the local Kokoro voices.
Push-Location $PSScriptRoot
try {
    node samples.cjs
    if ($LASTEXITCODE -ne 0) { throw "Kokoro failed" }
} finally { Pop-Location }
