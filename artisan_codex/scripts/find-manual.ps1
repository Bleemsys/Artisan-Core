param([string]$ArtGUIPath,[string]$ConfigPath,[switch]$AsJson)
$ErrorActionPreference='Stop'
$candidates=[System.Collections.Generic.List[string]]::new()
function Add-Location([string]$location){
    if([string]::IsNullOrWhiteSpace($location)){return}
    $expanded=[Environment]::ExpandEnvironmentVariables($location)
    if([IO.Path]::GetExtension($expanded) -eq '.exe'){$expanded=Split-Path -Parent $expanded}
    $candidates.Add($expanded);$candidates.Add((Join-Path $expanded 'manual'))
    $candidates.Add((Join-Path (Split-Path -Parent $expanded) 'manual'))
    $candidates.Add((Join-Path $expanded 'ArtGUI/manual'))
}
Add-Location $ArtGUIPath
$configs=@($ConfigPath,(Join-Path (Get-Location) 'artisan_config.json'),(Join-Path (Split-Path -Parent $PSScriptRoot) 'artisan_config.json'))
foreach($file in $configs){
    if($file -and (Test-Path -LiteralPath $file -PathType Leaf)){
        $config=Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
        foreach($key in @('manual_path','artgui_path','artisan_path')){if($config.$key){Add-Location ([string]$config.$key)}}
    }
}
if($env:OS -eq 'Windows_NT'){
    $registered=Get-ItemProperty -LiteralPath 'HKCU:\Software\Bleemsys\ArtGUI' -Name InstallLocation -ErrorAction SilentlyContinue
    if($registered){Add-Location $registered.InstallLocation}
    foreach($base in @($env:LOCALAPPDATA,$env:ProgramFiles,${env:ProgramFiles(x86)})){
        if($base){Add-Location (Join-Path $base 'Artisan Workbench');Add-Location (Join-Path $base 'Programs/Artisan Workbench');Add-Location (Join-Path $base 'ArtGUI')}
    }
}
$seen=@{}
foreach($candidate in $candidates){
    if($seen.ContainsKey($candidate)){continue};$seen[$candidate]=$true
    $manifest=Join-Path $candidate 'manifest.json'
    if(!(Test-Path -LiteralPath $manifest -PathType Leaf)){continue}
    $info=Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json
    if($info.product -ne 'ArtGUI manual'){continue}
    if(!(Test-Path -LiteralPath (Join-Path $candidate 'rst/en/ArtGUI.rst') -PathType Leaf)){continue}
    $root=(Resolve-Path -LiteralPath $candidate).Path
    $result=[ordered]@{manual_path=$root;artgui_version=$info.artgui_version;artisan_manual_version=$info.artisan_manual_version;rst_en=(Join-Path $root 'rst/en');rst_zh=(Join-Path $root 'rst/zh-CN');html_en=(Join-Path $root 'html/en/ArtGUI.html');html_zh=(Join-Path $root 'html/zh-CN/ArtGUI.html')}
    if($AsJson){$result | ConvertTo-Json}else{$result}
    exit 0
}
throw 'ArtGUI manual folder was not found. Supply -ArtGUIPath with the installed executable or program folder, or set artgui_path/manual_path in artisan_config.json.'
