/* ARCHON portable shell launcher, x64. Only native Windows APIs are linked. */
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
static WCHAR file[32768];
static void fail(void) {
    MessageBoxW(NULL,L"Extract the full portable folder. Open ARCHON.html with a current version of Edge or Chrome.",L"ARCHON AI",MB_ICONERROR);
    ExitProcess(1);
}
DWORD _tls_index;
void wWinMainCRTStartup(void) {
    DWORD n=GetModuleFileNameW(NULL,file,32768);
    if(!n || n>=32768) fail();
    while(n && file[n-1]!=L'\\') n--;
    if(!n || n+13>32768) fail();
    const WCHAR *target=L"ARCHON.html";
    while(*target) file[n++]=*target++;
    file[n]=0;
    WIN32_FILE_ATTRIBUTE_DATA stat;
    if(!GetFileAttributesExW(file,GetFileExInfoStandard,&stat) || stat.nFileSizeLow<1000000) fail();
    if((INT_PTR)ShellExecuteW(NULL,L"open",file,NULL,NULL,SW_SHOWNORMAL)<=32) fail();
    ExitProcess(0);
}
