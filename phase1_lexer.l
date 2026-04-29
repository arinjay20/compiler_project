%{
#include <stdio.h>
int line_no = 1;
FILE *fp;
void add(const char *t, const char *v) { if(fp) fprintf(fp, "%s %s %d\n", t, v, line_no); }
%}
%option noyywrap
%%
"int"|"float"|"void"    { add("TYPE", yytext); }
"if"                    { add("IF", yytext); }
"else"                  { add("ELSE", yytext); }
"while"                 { add("WHILE", yytext); }
"return"                { add("RETURN", yytext); }
[a-zA-Z_][a-zA-Z0-9_]*  { add("ID", yytext); }
[0-9]+(\.[0-9]+)?       { add("NUM", yytext); }
"+"|"-"|"*"|"/"         { add("OP", yytext); }
"<"|">"|"<="|">="|"=="|"!=" { add("RELOP", yytext); }
"="                     { add("ASSIGN", yytext); }
";"                     { add("SEMI", yytext); }
"{"                     { add("LBRACE", yytext); }
"}"                     { add("RBRACE", yytext); }
"("                     { add("LPAREN", yytext); }
")"                     { add("RPAREN", yytext); }
"//".*                  { /* skip */ }
[ \t]                   { /* skip */ }
\n                      { line_no++; }
.                       { /* ignore */ }
%%
int main(int argc, char** argv) {
    if(argc > 1) yyin = fopen(argv[1], "r");
    fp = fopen("tokens.txt", "w");
    if(fp) { yylex(); fclose(fp); printf("Lexical analysis done!\nTokens saved in tokens.txt\n"); }
    else printf("error opening tokens.txt\n");
    return 0;
}
