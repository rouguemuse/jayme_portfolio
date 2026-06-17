# Compile Resumes HTML into PDFs using Headless Chrome

$chromePath = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$inputHtml = "C:\Users\threa\.gemini\antigravity\scratch\jayme-portfolio\resume.html"
$outputPdf = "C:\Users\threa\.gemini\antigravity\scratch\jayme-portfolio\Jayme_Volstad_Strategic_Brief.pdf"

$inputAtsHtml = "C:\Users\threa\.gemini\antigravity\scratch\jayme-portfolio\jayme_ats_resume.html"
$outputAtsPdf = "C:\Users\threa\.gemini\antigravity\scratch\jayme-portfolio\Jayme_Volstad_AI_Operations_Resume.pdf"

if (Test-Path $chromePath) {
    # 1. Compile main 5-page strategic brief
    Write-Host "Compiling Jayme Volstad's Strategic Brief into PDF..."
    Start-Process -FilePath $chromePath -ArgumentList "--headless=new", "--disable-gpu", "--no-sandbox", "--no-pdf-header-footer", "--include-background-pdf", "--print-to-pdf=`"$outputPdf`"", "`"$inputHtml`"" -Wait
    
    if (Test-Path $outputPdf) {
        Write-Host "Strategic Brief PDF Compilation Successful!" -ForegroundColor Green
        Copy-Item $outputPdf "C:\Users\threa\.gemini\antigravity\scratch\Jayme_Volstad_Strategic_Brief.pdf" -Force
        Write-Host "Copied to scratch root: C:\Users\threa\.gemini\antigravity\scratch\Jayme_Volstad_Strategic_Brief.pdf" -ForegroundColor Green
    } else {
        Write-Error "Strategic Brief PDF file was not created."
    }

    # 2. Compile General AI Operations 2-page resume
    Write-Host "Compiling Jayme Volstad's AI Operations Resume into PDF..."
    Start-Process -FilePath $chromePath -ArgumentList "--headless=new", "--disable-gpu", "--no-sandbox", "--no-pdf-header-footer", "--include-background-pdf", "--print-to-pdf=`"$outputAtsPdf`"", "`"$inputAtsHtml`"" -Wait
    
    if (Test-Path $outputAtsPdf) {
        Write-Host "AI Operations Resume PDF Compilation Successful!" -ForegroundColor Green
        Copy-Item $outputAtsPdf "C:\Users\threa\.gemini\antigravity\scratch\Jayme_Volstad_AI_Operations_Resume.pdf" -Force
        Write-Host "Copied to scratch root: C:\Users\threa\.gemini\antigravity\scratch\Jayme_Volstad_AI_Operations_Resume.pdf" -ForegroundColor Green
    } else {
        Write-Error "AI Operations Resume PDF file was not created."
    }
} else {
    Write-Error "Google Chrome executable not found at: $chromePath"
}

