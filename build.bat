@echo off
echo Cleaning previous files...
del tac.txt 2>nul
del symbol_table.txt 2>nul
del optimized_tac.txt 2>nul
del tokens.txt 2>nul
del lex.yy.c 2>nul
del phase1_lexer.exe 2>nul
del phase2_parser.exe 2>nul
del phase3_optimizer.exe 2>nul

echo compiling flex lexer...
"C:\Users\arinj\AppData\Local\Microsoft\WinGet\Packages\WinFlexBison.win_flex_bison_Microsoft.Winget.Source_8wekyb3d8bbwe\win_flex.exe" phase1_lexer.l
if errorlevel 1 (
    echo [Fallback] win_flex failed, trying 'flex' command...
    flex phase1_lexer.l
)
gcc lex.yy.c -o phase1_lexer.exe

echo compiling parser...
gcc phase2_parser.c -o phase2_parser.exe

echo compiling optimizer...
gcc phase3_optimizer.c -o phase3_optimizer.exe

echo.
echo running lexer...
phase1_lexer.exe sample_input.c

echo.
echo running parser...
phase2_parser.exe

echo.
echo running optimizer...
phase3_optimizer.exe

echo.
echo process finished
