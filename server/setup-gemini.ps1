$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$form = New-Object System.Windows.Forms.Form
$form.Text = 'StyleLoop | Connect Gemini'
$form.StartPosition = 'CenterScreen'
$form.ClientSize = New-Object System.Drawing.Size(510,245)
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.Font = New-Object System.Drawing.Font('Segoe UI',10)
$label = New-Object System.Windows.Forms.Label
$label.SetBounds(20,16,470,48)
$label.Text = 'Paste your Gemini key. One short test request uses Google quota and may incur charges. The key is saved locally in server/.env.'
$inputBox = New-Object System.Windows.Forms.TextBox
$inputBox.SetBounds(20,70,465,32)
$inputBox.UseSystemPasswordChar = $true
$submit = New-Object System.Windows.Forms.Button
$submit.SetBounds(325,111,160,36)
$submit.Text = 'Verify and save'
$link = New-Object System.Windows.Forms.LinkLabel
$link.SetBounds(20,119,240,28)
$link.Text = 'Open Google AI Studio'
$link.Add_LinkClicked({Start-Process 'https://aistudio.google.com/apikey'})
$status = New-Object System.Windows.Forms.Label
$status.SetBounds(20,161,465,67)
$status.Text = 'Select Create API key in Google AI Studio. Paste it here, never in chat.'
$form.Controls.AddRange(@($label,$inputBox,$submit,$link,$status))
$form.AcceptButton = $submit
$nodePath = (Get-Command node.exe).Source
$baseDir = $PSScriptRoot
$submit.Add_Click({
 if($submit.Text -eq 'Done'){ $form.Close(); return }
 $submit.Enabled=$false
 $status.Text='Waiting for a test reply from Gemini...'
 $form.Refresh()
 try {
 $info=New-Object System.Diagnostics.ProcessStartInfo
 $info.FileName=$nodePath
 $info.Arguments='setup-gemini.mjs'
 $info.WorkingDirectory=$baseDir
 $info.UseShellExecute=$false
 $info.CreateNoWindow=$true
 $info.RedirectStandardInput=$true
 $info.RedirectStandardOutput=$true
 $info.RedirectStandardError=$true
 $proc=[System.Diagnostics.Process]::Start($info)
 $proc.StandardInput.WriteLine($inputBox.Text)
 $inputBox.Clear()
 $proc.StandardInput.Close()
 $status.Text=$proc.StandardOutput.ReadToEnd().Trim()
 $proc.WaitForExit()
 if($proc.ExitCode -eq 0){$submit.Text='Done';$inputBox.Enabled=$false}
 $proc.Dispose()
 } catch { $status.Text='Setup could not run. Check that Node.js is installed.' }
 $submit.Enabled=$true
})
$form.Add_Shown({$form.Activate();$inputBox.Focus()})
[void]$form.ShowDialog()
$form.Dispose()
