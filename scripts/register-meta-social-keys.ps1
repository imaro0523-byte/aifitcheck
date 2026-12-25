# Opens a small window for Instagram Reels & Threads keys, checks them with Meta's API,
# and stores them in gitignored shorts-secrets\meta\social-tokens.json.
# Tokens are never printed, logged, or echoed.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$repoRoot = Split-Path -Parent $PSScriptRoot
$secretsDir = Join-Path (Join-Path $repoRoot 'shorts-secrets') 'meta'
$secretsPath = Join-Path $secretsDir 'social-tokens.json'
$igApiVersion = 'v27.0'

function Read-TokenStore {
  if (Test-Path $secretsPath) {
    try {
      $raw = Get-Content -Path $secretsPath -Raw -Encoding UTF8
      $parsed = ConvertFrom-Json $raw
      $map = @{}
      foreach ($p in $parsed.PSObject.Properties) { $map[$p.Name] = $p.Value }
      return $map
    } catch { return @{} }
  }
  return @{}
}

function Save-TokenStore([hashtable]$store) {
  New-Item -ItemType Directory -Force -Path $secretsDir | Out-Null
  $tmp = "$secretsPath.tmp"
  $json = ($store | ConvertTo-Json -Depth 6) + "`n"
  [System.IO.File]::WriteAllText($tmp, $json, [System.Text.UTF8Encoding]::new($false))
  Move-Item -Path $tmp -Destination $secretsPath -Force
}

# When the token stops working (epoch seconds). 0 = never, or Meta did not say.
function Get-InstagramTokenExpiry([string]$token, [string]$mode, [int64]$now) {
  if ($mode -eq 'instagram_login') { return $now + (60 * 86400) }
  try {
    $enc = [Uri]::EscapeDataString($token)
    $dbg = Invoke-RestMethod "https://graph.facebook.com/$igApiVersion/debug_token?input_token=$enc&access_token=$enc" -TimeoutSec 20
    return [int64]$dbg.data.expires_at
  } catch { return [int64]0 }
}

$form = New-Object System.Windows.Forms.Form
$form.Text = 'AISpecLab 인스타그램 · 스레드 키 등록'
$form.ClientSize = '560,460'
$form.StartPosition = 'CenterScreen'
$form.TopMost = $true
$form.Font = New-Object System.Drawing.Font('Malgun Gothic', 10)

$boxes = @{}
$y = 14

$modeLabel = New-Object System.Windows.Forms.Label
$modeLabel.Text = 'Instagram 로그인 방식 (새 앱은 Unified Login 권장)'
$modeLabel.Location = "15,$y"; $modeLabel.AutoSize = $true
$modeBox = New-Object System.Windows.Forms.ComboBox
$modeBox.Location = "15,$($y + 24)"; $modeBox.Width = 530; $modeBox.DropDownStyle = 'DropDownList'
[void]$modeBox.Items.Add('Unified Login (권장, 내 PC 영상 직접 업로드)')
[void]$modeBox.Items.Add('기존 Instagram Login (공개 URL 방식)')
$modeBox.SelectedIndex = 0
$form.Controls.AddRange(@($modeLabel, $modeBox))
$y += 62

foreach ($row in @(
    @('igToken', 'Instagram 액세스 토큰 (나중에 넣으려면 비워 두세요)', $true),
    @('igUserId', 'Instagram 프로페셔널 계정 ID (비워 두면 토큰으로 자동 확인)', $false),
    @('thToken', 'Threads 장기 액세스 토큰 (나중에 넣으려면 비워 두세요)', $true),
    @('thUserId', 'Threads 사용자 ID (비워 두면 토큰으로 자동 확인)', $false))) {
  $label = New-Object System.Windows.Forms.Label
  $label.Text = $row[1]; $label.Location = "15,$y"; $label.AutoSize = $true
  $box = New-Object System.Windows.Forms.TextBox
  $box.Location = "15,$($y + 24)"; $box.Width = 530; $box.UseSystemPasswordChar = $row[2]
  $form.Controls.AddRange(@($label, $box))
  $boxes[$row[0]] = $box
  $y += 62
}

$note = New-Object System.Windows.Forms.Label
$note.Text = '키를 저장해도 자동 게시는 꺼져 있습니다. 설정에서 켜야 실제로 올라갑니다.'
$note.Location = "15,$y"; $note.Size = '530,24'; $note.ForeColor = [System.Drawing.Color]::DimGray
$form.Controls.Add($note)
$y += 28

$status = New-Object System.Windows.Forms.Label
$status.Location = "15,$y"; $status.Size = '530,54'
$form.Controls.Add($status)

$save = New-Object System.Windows.Forms.Button
$save.Text = '확인 후 저장'; $save.Location = '425,412'; $save.Size = '120,34'
$form.Controls.Add($save)

$save.Add_Click({
  $igToken = $boxes.igToken.Text.Trim()
  $igUserId = $boxes.igUserId.Text.Trim()
  $thToken = $boxes.thToken.Text.Trim()
  $thUserId = $boxes.thUserId.Text.Trim()
  $apiMode = if ($modeBox.SelectedIndex -eq 0) { 'unified' } else { 'instagram_login' }
  $nowEpoch = [int64][DateTimeOffset]::UtcNow.ToUnixTimeSeconds()

  $done = @()
  $save.Enabled = $false
  $status.Text = 'Meta 서버에서 키를 확인하는 중입니다...'
  $form.Refresh()

  try {
    $store = Read-TokenStore

    if ($igToken) {
      $headers = @{ Authorization = "Bearer $igToken" }
      $igUsername = ''
      $clientBusinessId = ''
      if ($apiMode -eq 'unified') {
        try {
          $meBiz = Invoke-RestMethod "https://graph.facebook.com/$igApiVersion/me?fields=client_business_id" -Headers $headers -TimeoutSec 20
          if ($meBiz.client_business_id) { $clientBusinessId = [string]$meBiz.client_business_id }
        } catch { }

        if (-not $igUserId) {
          try {
            $assigned = Invoke-RestMethod "https://graph.facebook.com/$igApiVersion/me/assigned_instagram_accounts?fields=id,username" -Headers $headers -TimeoutSec 20
            if (-not $assigned.data -or $assigned.data.Count -eq 0) {
              throw '연결된 Instagram 프로페셔널 계정을 찾지 못했습니다. 계정 ID를 직접 입력하거나 권한을 확인해 주세요.'
            }
            $igUserId = [string]$assigned.data[0].id
            $igUsername = [string]$assigned.data[0].username
          } catch {
            if ($_.Exception.Message -like '*찾지 못했습니다*') { throw }
            throw 'Instagram Unified Login 토큰 확인에 실패했습니다. 토큰과 권한을 다시 확인해 주세요.'
          }
        } else {
          try {
            $igInfo = Invoke-RestMethod "https://graph.facebook.com/$igApiVersion/${igUserId}?fields=id,username" -Headers $headers -TimeoutSec 20
            $igUsername = [string]$igInfo.username
          } catch {
            throw 'Instagram 계정 ID 또는 토큰이 맞지 않습니다. 다시 확인해 주세요.'
          }
        }
      } else {
        try {
          $igMe = Invoke-RestMethod "https://graph.instagram.com/$igApiVersion/me?fields=user_id,username" -Headers $headers -TimeoutSec 20
          $entry = if ($igMe.data -and $igMe.data.Count -gt 0) { $igMe.data[0] } else { $igMe }
          if (-not $igUserId -and $entry.user_id) { $igUserId = [string]$entry.user_id }
          if (-not $igUserId -and $entry.id) { $igUserId = [string]$entry.id }
          $igUsername = [string]$entry.username
        } catch {
          throw 'Instagram Login 토큰 확인에 실패했습니다. 토큰을 다시 확인해 주세요.'
        }
      }

      if (-not $igUserId) { throw 'Instagram 계정 ID를 확인할 수 없습니다.' }
      $igExpiresAt = Get-InstagramTokenExpiry $igToken $apiMode $nowEpoch
      $store['instagram'] = @{
        accessToken = $igToken
        userId = $igUserId
        username = $igUsername
        apiMode = $apiMode
        apiVersion = $igApiVersion
        expiresAt = $igExpiresAt
        issuedAt = $nowEpoch
        lastRefreshedAt = 0
        appId = ''
        appSecret = ''
        clientBusinessId = $clientBusinessId
      }
      Save-TokenStore $store
      $done += if ($igUsername) { "Instagram (@$igUsername)" } else { 'Instagram' }
    }

    if ($thToken) {
      $headers = @{ Authorization = "Bearer $thToken" }
      $thUsername = ''
      try {
        $thMe = Invoke-RestMethod 'https://graph.threads.com/v1.0/me?fields=id,username' -Headers $headers -TimeoutSec 20
        if (-not $thUserId -and $thMe.id) { $thUserId = [string]$thMe.id }
        $thUsername = [string]$thMe.username
      } catch {
        throw 'Threads 토큰 확인에 실패했습니다. 장기 토큰과 threads_basic 권한을 확인해 주세요.'
      }
      if (-not $thUserId) { throw 'Threads 사용자 ID를 확인할 수 없습니다.' }

      $thExpiresAt = $nowEpoch + (60 * 86400)
      $thDataExp = $nowEpoch + (90 * 86400)
      try {
        $enc = [Uri]::EscapeDataString($thToken)
        $dbg = Invoke-RestMethod "https://graph.threads.com/v1.0/debug_token?input_token=$enc&access_token=$enc" -TimeoutSec 20
        if ($dbg.data.expires_at) { $thExpiresAt = [int64]$dbg.data.expires_at }
        if ($dbg.data.data_access_expires_at) { $thDataExp = [int64]$dbg.data.data_access_expires_at }
      } catch { }

      $store['threads'] = @{
        accessToken = $thToken
        userId = $thUserId
        username = $thUsername
        expiresAt = $thExpiresAt
        dataAccessExpiresAt = $thDataExp
        issuedAt = $nowEpoch
        lastRefreshedAt = 0
        appId = ''
        appSecret = ''
      }
      Save-TokenStore $store
      $done += if ($thUsername) { "Threads (@$thUsername)" } else { 'Threads' }
    }

    if ($done.Count -gt 0) {
      foreach ($b in $boxes.Values) { $b.Clear() }
      $status.Text = "저장했습니다: $($done -join ', ').`r`n저장 위치: shorts-secrets\meta\social-tokens.json (Git 제외). 이 창을 닫아도 됩니다."
    } else {
      $status.Text = '입력된 토큰이 없습니다.'
    }
  } catch {
    $prefix = if ($done.Count -gt 0) { "$($done -join ', ') 저장됨. " } else { '' }
    $status.Text = "$prefix$($_.Exception.Message)"
  }
  $save.Enabled = $true
})

[void]$form.ShowDialog()
