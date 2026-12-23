# Opens a small window for the social-posting keys, checks them with each service, and stores
# them as GitHub secrets through `gh`. Keys are never printed, logged or written to disk.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$repo = 'imaro0523-byte/aifitcheck'

function Set-RepoSecret([string]$name, [string]$value) {
  $psi = New-Object System.Diagnostics.ProcessStartInfo 'gh', "secret set $name -R $repo"
  $psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.CreateNoWindow = $true
  $p = [System.Diagnostics.Process]::Start($psi)
  $p.StandardInput.Write($value); $p.StandardInput.Close(); $p.WaitForExit()
  if ($p.ExitCode -ne 0) { throw "GitHub 저장 실패: $name" }
}

$form = New-Object System.Windows.Forms.Form
$form.Text = 'AISpecLab 자동 홍보 키 등록'; $form.ClientSize = '520,300'; $form.StartPosition = 'CenterScreen'
$form.TopMost = $true; $form.Font = New-Object System.Drawing.Font('Malgun Gothic', 10)
$boxes = @{}; $y = 15
foreach ($row in @(
    @('handle', 'Bluesky 주소 (예: aispeclab.bsky.social)', $false),
    @('app', 'Bluesky 앱 비밀번호 (xxxx-xxxx-xxxx-xxxx)', $true),
    @('devto', 'Dev.to API 키 (나중에 넣으려면 비워 두세요)', $true))) {
  $label = New-Object System.Windows.Forms.Label
  $label.Text = $row[1]; $label.Location = "15,$y"; $label.AutoSize = $true
  $box = New-Object System.Windows.Forms.TextBox
  $box.Location = "15,$($y + 24)"; $box.Width = 490; $box.UseSystemPasswordChar = $row[2]
  $form.Controls.AddRange(@($label, $box)); $boxes[$row[0]] = $box; $y += 62
}
$status = New-Object System.Windows.Forms.Label
$status.Location = "15,$y"; $status.Size = '490,44'; $form.Controls.Add($status)
$save = New-Object System.Windows.Forms.Button
$save.Text = '확인 후 저장'; $save.Location = '385,255'; $save.Size = '120,34'; $form.Controls.Add($save)

$save.Add_Click({
  $handle = $boxes.handle.Text.Trim().TrimStart('@'); $app = $boxes.app.Text.Trim(); $devto = $boxes.devto.Text.Trim()
  $done = @(); $save.Enabled = $false; $status.Text = '확인하는 중입니다...'; $form.Refresh()
  try {
    if ($handle -or $app) {
      if ($app -notmatch '^[a-z0-9]{4}(-[a-z0-9]{4}){3}$') { throw '앱 비밀번호 형식이 아닙니다. 계정 비밀번호가 아닌 앱 비밀번호를 넣어 주세요.' }
      $body = @{ identifier = $handle; password = $app } | ConvertTo-Json
      try { Invoke-RestMethod 'https://bsky.social/xrpc/com.atproto.server.createSession' -Method Post -ContentType 'application/json' -Body $body | Out-Null }
      catch { throw 'Bluesky 로그인이 안 됩니다. 주소와 앱 비밀번호를 다시 확인해 주세요.' }
      Set-RepoSecret 'BLUESKY_HANDLE' $handle; Set-RepoSecret 'BLUESKY_APP_PASSWORD' $app; $done += 'Bluesky'
    }
    if ($devto) {
      try { Invoke-RestMethod 'https://dev.to/api/users/me' -Headers @{ 'api-key' = $devto } -UserAgent 'AISpecLabBot/1.0' | Out-Null }
      catch { throw 'Dev.to 키가 맞지 않습니다. 다시 확인해 주세요.' }
      Set-RepoSecret 'DEVTO_API_KEY' $devto; $done += 'Dev.to'
    }
    if ($done) {
      foreach ($b in $boxes.Values) { $b.Clear() }
      $status.Text = "저장했습니다: $($done -join ', '). 이 창을 닫아도 됩니다."
    } else { $status.Text = '입력된 값이 없습니다.' }
  } catch { $status.Text = "$(if ($done) { "$($done -join ', ') 저장됨. " })$($_.Exception.Message)" }
  $save.Enabled = $true
})
[void]$form.ShowDialog()
