#include <stdio.h>
#include <string.h>

struct node { char str[200], type, lhs[50], arg1[50], arg2[50]; int dead; } inst[1000];
int count = 0, u_cnt = 0;
char used[100][50];

int is_var(const char *ch) {
    return ch && ((ch[0]>='A'&&ch[0]<='Z') || (ch[0]>='a'&&ch[0]<='z') || ch[0]=='_');
}

void mark(const char *v) {
    for(int i=0; i<u_cnt; i++) if(!strcmp(used[i], v)) return;
    strcpy(used[u_cnt++], v);
}

int check(const char *v) {
    for(int i=0; i<u_cnt; i++) if(!strcmp(used[i], v)) return 1;
    return 0;
}

int main() {
    FILE *fp = fopen("tac.txt", "r");
    if(!fp) return printf("Error: no tac file\n"), 0;
    
    char line[200];
    while(fgets(line, sizeof(line), fp)) {
        line[strcspn(line, "\r\n")] = 0;
        if(!line[0]) continue;
        
        struct node *n = &inst[count++];
        strcpy(n->str, line);
        n->dead = 0; n->arg2[0] = 0; n->arg1[0] = 0; n->lhs[0] = 0;
        
        char op[10], label[50];
        if(line[strlen(line)-1] == ':') n->type = 'L';
        else if(!strncmp(line, "goto", 4)) { n->type = 'G'; sscanf(line, "goto %s", n->lhs); }
        else if(!strncmp(line, "return", 6)) { n->type = 'R'; sscanf(line, "return %s", n->arg1); }
        else if(!strncmp(line, "if", 2)) { n->type = 'I'; sscanf(line, "if %s %s %s goto %s", n->arg1, op, n->arg2, label); }
        else if(sscanf(line, "%s = %s %s %s", n->lhs, n->arg1, op, n->arg2) >= 2) n->type = '=';
    }
    fclose(fp);

    int reach = 1, changed = 1;
    for(int i=0; i<count; i++) {
        if(inst[i].type == 'L') reach = 1;
        if(!reach) inst[i].dead = 1;
        if(!inst[i].dead && (inst[i].type == 'G' || inst[i].type == 'R')) reach = 0;
    }

    while(changed) {
        changed = u_cnt = 0;
        for(int i=0; i<count; i++) {
            if(inst[i].dead) continue;
            if(is_var(inst[i].arg1)) mark(inst[i].arg1);
            if(is_var(inst[i].arg2)) mark(inst[i].arg2);
        }
        for(int i=0; i<count; i++) {
            if(!inst[i].dead && inst[i].type == '=' && !check(inst[i].lhs)) {
                inst[i].dead = 1;
                changed = 1;
            }
        }
        
        // Loop Invariant Code Motion and Constant Folding loop
        for(int i=0; i<count; i++) {
            if(inst[i].dead) continue;
            // Constant folding
            if(inst[i].type == '=') {
                int v1, v2;
                if(inst[i].arg2[0] && sscanf(inst[i].arg1, "%d", &v1) == 1 && sscanf(inst[i].arg2, "%d", &v2) == 1) {
                    char op[10]; sscanf(inst[i].str, "%*s = %*s %s %*s", op);
                    int res = 0;
                    if(!strcmp(op, "+")) res = v1 + v2;
                    else if(!strcmp(op, "-")) res = v1 - v2;
                    else if(!strcmp(op, "*")) res = v1 * v2;
                    else if(!strcmp(op, "/")) res = v2 != 0 ? v1 / v2 : 0;
                    
                    sprintf(inst[i].str, "%s = %d", inst[i].lhs, res);
                    strcpy(inst[i].arg1, ""); strcpy(inst[i].arg2, "");
                    inst[i].type = '='; // simplify to a constant assignment
                    changed = 1;
                }
            }
            // Loop Invariant Code Motion
            if(inst[i].type == 'G') {
                int ls_idx = -1;
                for(int j=0; j<i; j++) {
                    if(inst[j].type == 'L' && !strncmp(inst[j].str, inst[i].lhs, strlen(inst[i].lhs))) {
                        ls_idx = j; break;
                    }
                }
                if(ls_idx != -1) {
                    for(int j=ls_idx+1; j<i; j++) {
                        if(inst[j].type == '=' && !inst[j].dead) {
                            int inv = 1;
                            for(int k=ls_idx; k<=i; k++) {
                                if(inst[k].type == '=' && !inst[k].dead) {
                                    if(inst[j].arg1[0] && !strcmp(inst[k].lhs, inst[j].arg1)) inv = 0;
                                    if(inst[j].arg2[0] && !strcmp(inst[k].lhs, inst[j].arg2)) inv = 0;
                                }
                            }
                            // Variables that don't depend on loop modifications are invariant.
                            if(inv) {
                                struct node temp = inst[j];
                                for(int k=j; k>ls_idx; k--) inst[k] = inst[k-1];
                                inst[ls_idx] = temp;
                                changed = 1;
                                break;
                            }
                        }
                    }
                }
            }
        }
    }

    FILE *out = fopen("optimized_tac.txt", "w");
    printf("\nDead Code Elimination Output:\n");
    for(int i=0; i<count; i++) {
        if(!inst[i].dead) {
            fprintf(out, "%s\n", inst[i].str);
            printf("%s\n", inst[i].str);
        } else printf("// removed dead line -> %s\n", inst[i].str);
    }
    fclose(out);
    printf("\nOptimizer done!!! check optimized_tac.txt\n");
    return 0;
}
