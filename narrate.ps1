Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.SelectVoice("Microsoft Huihui Desktop")
$voice.Rate=2
$env:NODE_NO_WARNINGS=1
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$output=node -e "eval(require('fs').readFileSync('public/features.js','utf8')+';console.log(JSON.stringify(features))')"
$data=ConvertFrom-Json -InputObject $output
for($i=0;$i -lt 3;$i++){
 $argsList=@()
 $graph=''
 $seq=''
 $j=0
 foreach($scene in $data[$i][1]){
 $wav=Join-Path $env:TEMP "frames-$i-$j.wav"
 $voice.SetOutputToWaveFile($wav)
 $voice.Speak($scene[2])
 $voice.SetOutputToNull()
 $argsList+=@('-i',$wav)
 $graph+="[$j]atempo=1.12,apad,atrim=duration=6[a$j];"
 $seq+="[a$j]"
 $j++
 }
 $graph+=$seq+"concat=n=$j"+":v=0:a=1[out]"
 ffmpeg -loglevel error -y @argsList -filter_complex $graph -map '[out]' -b:a 64k "public/voice$i.mp3"
}
