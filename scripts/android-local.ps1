# Use a pre-existing, per-user Windows signing identity. Never generate a
# replacement when a signing file is missing. Keep the password out of argv.
$ErrorActionPreference = 'Stop'
$signing = Join-Path $env:USERPROFILE '.android\star-duel-constellation'
$store = Join-Path $signing 'star-duel.p12'
$protected = Join-Path $signing 'store-pass.dpapi'
if (!(Test-Path -LiteralPath $store -PathType Leaf) -or !(Test-Path -LiteralPath $protected -PathType Leaf)) {
    throw 'Existing signing files required. Do not replace the production signing key.'
}
$previousStore = $env:STAR_ANDROID_KEYSTORE
$previousPass = $env:STAR_ANDROID_STORE_PASS
$pass = ConvertTo-SecureString (Get-Content -LiteralPath $protected -Raw).Trim()
try {
    $env:STAR_ANDROID_KEYSTORE = $store
    $env:STAR_ANDROID_STORE_PASS = [pscredential]::new('app', $pass).GetNetworkCredential().Password
    python -X utf8 -B -u (Join-Path $PSScriptRoot 'android.py') @args
    if ($LASTEXITCODE) { throw 'Android packaging failed' }
} finally {
    $env:STAR_ANDROID_STORE_PASS = $previousPass
    $env:STAR_ANDROID_KEYSTORE = $previousStore
    $pass.Dispose()
}
