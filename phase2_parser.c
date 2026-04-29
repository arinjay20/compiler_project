#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>

struct Token { char type[100], val[100]; int line; } toks[2000];
int t_idx = 0, curr = 0, t_no = 1, l_no = 1, sym_cnt = 0;
FILE *f_tac, *f_sym;
char sym_names[100][100], sym_types[100][100];

void err(const char *fmt, ...) {
    printf("\nError at line %d: ", (curr < t_idx) ? toks[curr].line : -1);
    va_list ap; va_start(ap, fmt); vprintf(fmt, ap); va_end(ap);
    printf("\n"); exit(1);
}

void emit(const char *fmt, ...) {
    va_list ap1, ap2;
    va_start(ap1, fmt); va_start(ap2, fmt);
    vfprintf(f_tac, fmt, ap1); vprintf(fmt, ap2);
    va_end(ap1); va_end(ap2);
}

int is_type(const char *t) { return curr < t_idx && !strcmp(toks[curr].type, t); }

void match(const char *exp) {
    if(!is_type(exp)) {
        if (curr < t_idx) err("Syntax error: Expected %s but got %s", exp, toks[curr].type);
        else err("Syntax error: Expected %s but got EOF", exp);
    }
    curr++;
}

int is_decl(const char *id) {
    for(int i=0; i<sym_cnt; i++) if(!strcmp(sym_names[i], id)) return 1;
    return 0;
}

void parse_stmts();

void term(char *res) {
    if(is_type("ID")) {
        if(!is_decl(toks[curr].val)) err("Variable %s not declared", toks[curr].val);
        strcpy(res, toks[curr++].val);
    } else if(is_type("NUM")) strcpy(res, toks[curr++].val);
    else err("Term expected");
}

void expr(char *res) {
    term(res);
    while(is_type("OP")) {
        char op[10], rhs[50], tmp[10];
        strcpy(op, toks[curr++].val);
        term(rhs);
        sprintf(tmp, "t%d", t_no++);
        emit("%s = %s %s %s\n", tmp, res, op, rhs);
        strcpy(res, tmp);
    }
}

void cond(char *res) {
    char lhs[50]; expr(lhs);
    if(is_type("RELOP")) {
        char op[10], rhs[50];
        strcpy(op, toks[curr++].val); expr(rhs);
        sprintf(res, "%s %s %s", lhs, op, rhs);
    } else sprintf(res, "%s != 0", lhs);
}

void statement() {
    if(curr >= t_idx) return;
    
    if(is_type("TYPE")) {
        char t[20], id[50];
        strcpy(t, toks[curr++].val);
        if(!is_type("ID")) err("ID expected");
        strcpy(id, toks[curr++].val);
        match("SEMI");
        if(is_decl(id)) err("multiple declaration of %s", id);
        strcpy(sym_names[sym_cnt], id);
        strcpy(sym_types[sym_cnt++], t);
        fprintf(f_sym, "%s\t%s\n", id, t);
    } else if(is_type("ID")) {
        char id[50], ext[50];
        strcpy(id, toks[curr++].val);
        if(!is_decl(id)) err("Variable not defined");
        match("ASSIGN"); expr(ext); match("SEMI");
        emit("%s = %s\n", id, ext);
    } else if(is_type("IF")) {
        curr++; match("LPAREN"); char cnd[100]; cond(cnd); match("RPAREN"); match("LBRACE");
        int lt = l_no++, lf = l_no++, le = l_no++;
        emit("if %s goto L%d\ngoto L%d\nL%d:\n", cnd, lt, lf, lt);
        parse_stmts(); match("RBRACE");
        
        if(is_type("ELSE")) {
            curr++; match("LBRACE");
            emit("goto L%d\nL%d:\n", le, lf);
            parse_stmts(); match("RBRACE");
            emit("L%d:\n", le);
        } else emit("L%d:\n", lf);
    } else if(is_type("WHILE")) {
        curr++; match("LPAREN");
        int ls = l_no++, lt = l_no++, le = l_no++;
        emit("L%d:\n", ls);
        char cnd[100]; cond(cnd); match("RPAREN"); match("LBRACE");
        emit("if %s goto L%d\ngoto L%d\nL%d:\n", cnd, lt, le, lt);
        parse_stmts(); match("RBRACE");
        emit("goto L%d\nL%d:\n", ls, le);
    } else if(is_type("RETURN")) {
        curr++;
        if(is_type("ID") || is_type("NUM")) emit("return %s\n", toks[curr++].val);
        else emit("return\n");
        match("SEMI");
    }
}

void parse_stmts() {
    while(curr < t_idx && !is_type("RBRACE")) statement();
}

int main() {
    FILE *f = fopen("tokens.txt", "r");
    if(!f) return printf("cannot find tokens.txt file!\n"), 0;
    
    while(fscanf(f, "%s %s %d", toks[t_idx].type, toks[t_idx].val, &toks[t_idx].line) == 3) {
        if(++t_idx >= 2000) break;
    }
    fclose(f);
    
    f_tac = fopen("tac.txt", "w");
    f_sym = fopen("symbol_table.txt", "w");
    fprintf(f_sym, "Name\tType\n----------------\n");
    printf("Starting Parser & Semantic Analysis...\n");
    
    if(is_type("TYPE")) curr++;
    if(is_type("ID") && !strcmp(toks[curr].val, "main")) curr++;
    match("LPAREN"); match("RPAREN"); match("LBRACE");
    parse_stmts(); match("RBRACE");
    
    fclose(f_tac); fclose(f_sym);
    printf("\nParsing completed successfully. TAC generated.\n");
    return 0;
}
