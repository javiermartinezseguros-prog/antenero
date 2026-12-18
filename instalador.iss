; Instalador de Antenero (Inno Setup 6). Lo corre compilar.ps1 con: ISCC.exe /DVersion=x.y.z /DOrigen=<programa armado> /DSalida=<carpeta>
; Se instala solo para quien lo instala (no pide administrador). Desinstalar no borra tus antenas (%APPDATA%\Antenero).
[Setup]
AppId={{8C1F6E0A-3B7D-4E52-9A64-2F0D5B91C7E3}
AppName=Antenero
AppVersion={#Version}
AppPublisher=Pablo Martínez
DefaultDirName={autopf}\Antenero
DisableProgramGroupPage=yes
OutputDir={#Salida}
OutputBaseFilename=Instalador_Antenero_{#Version}
SetupIconFile=icono.ico
UninstallDisplayIcon={app}\Antenero.exe
Compression=lzma2/ultra64
SolidCompression=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes

[Languages]
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "icono"; Description: "Crear un acceso directo en el Escritorio"; GroupDescription: "Accesos directos:"

[Files]
Source: "{#Origen}\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
Source: "LICENCIAS_TERCEROS.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\Antenero"; Filename: "{app}\Antenero.exe"
Name: "{autodesktop}\Antenero"; Filename: "{app}\Antenero.exe"; Tasks: icono

[Run]
Filename: "{app}\Antenero.exe"; Description: "Abrir Antenero"; Flags: nowait postinstall skipifsilent
