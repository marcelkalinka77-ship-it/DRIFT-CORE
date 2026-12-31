DRIFT CORE 3.2 (port 10000)

URUCHOMIENIE
1. Rozpakuj całe archiwum ZIP do zwykłego folderu.
2. Uruchom Uruchom-gre.bat. Gra otworzy się w osobnym oknie Chrome lub Edge.
   Uruchom-w-przegladarce.bat otwiera ją w zwykłej karcie.
   Adres ręczny: http://localhost:10000
3. Czarne okno to serwer gry. Zostaw je otwarte. Ctrl+C kończy jego pracę.
Niczego nie trzeba instalować. Internet nie jest potrzebny.

GDY GRA DZIAŁA WOLNO
Włącz licznik klawiszem F3. Przy kilku FPS przeglądarka zwykle liczy grafikę
procesorem. Włącz w niej akcelerację sprzętową i uruchom ją ponownie.
Potem wybierz niższy preset w Ustawieniach. Gra sama obniża jakość, jeśli
automatyka jest włączona.

USTAWIENIA GRAFIKI
Presety: LOW, MEDIUM, HIGH, ULTRA, HYPER i CUSTOM. Przy pierwszym uruchomieniu domyślnie wybierany jest HYPER; automatyczna kontrola płynności może obniżyć rozdzielczość na słabszym sprzęcie. Każdy parametr zmienisz też osobno.
Widoczność (Dobra, Słaba, Prawie zero) ustawisz przed jazdą.
Drogi: Przełęcz (szeroka) i Leśny trakt (wąska). Wybierasz je przed jazdą
i przy tworzeniu pokoju.
Asystent trasy na desce odlicza metry do zakrętu. N włącza go i wyłącza.

GRA ZE ZNAJOMYMI I NA TELEFONIE
Uruchom-dla-znajomych-LAN.bat wypisze adres do wpisania na innych komputerach
i telefonach w tej samej sieci Wi-Fi. Zapora Windows zapyta o zgodę: zezwól
tylko dla sieci prywatnych. Telefon trzymaj poziomo. Sterowanie dotykowe ma kierownicę lub przyciski i można je przestawiać w zakładce PHONE.
Połączenie w sieci lokalnej nie jest szyfrowane, więc nie używajcie haseł
z innych serwisów. Do gry przez internet potrzebny jest hosting z HTTPS.
W pokoju kod i liczba graczy są zawsze na górze ekranu. Właściciel włącza
i wyłącza zderzenia aut w menu pauzy.

STEROWANIE (klawisze zmienisz w grze)
W / S       gaz, hamulec i wsteczny      A / D   skręt
Spacja      hamulec ręczny               Shift   sprzęgło (przytrzymaj)
Shift + E   wyższy bieg                  E       uruchom zgaszony silnik
Shift + Q   niższy bieg                  I       zapłon
T           tryb skrzyni                 V       kamera
B           wycieraczki                  L       światła
H           klakson                      R       ustaw auto na drodze
Tab         lista graczy                 F3      licznik FPS
F           wysiądź / wsiądź             N       asystent trasy
Esc         pauza                        Działa też pad. Zakładka WHEEL pozwala ustawić oś skrętu, pedały i ich odwrócenie. Kierownica musi być wykrywana przez Gamepad API przeglądarki; nie każdy model/sterownik jest zgodny. W zakładce WHEEL można skonfigurować oś skrętu, pedały i ich odwrócenie; zgodność kierownicy zależy od sterownika i przeglądarki (Gamepad API).
Jeśli Windows zapyta o klawisze trwałe po kilku wciśnięciach Shift, wyłącz
ten skrót w oknie, które się pojawi, albo zmień klawisz sprzęgła.

JAK DRIFTOWAĆ
Rozpędź się do 45-60 km/h na dwójce, skręć w łuk i krótko pociągnij ręczny.
Trzymaj gaz i kontruj w stronę poślizgu. Odjęcie gazu prostuje auto.
Samym gazem i skrętem też zerwiesz tył. Skręt pogłębia kąt, kontra go zmniejsza.
Audi jest cięższe i ma quattro: potrzebuje więcej gazu i wcześniejszej kontry.
Mazda jest najlżejsza i najłatwiejsza na początek.

WŁASNE NAGRANIA SILNIKÓW
Dźwięki są syntezowane: każde auto ma własny model silnika i rozrusznika. Aby użyć prawdziwych nagrań,
wrzuć zapętlone pliki do public/assets/sounds i wpisz je w sounds.json:
{ "e36": [ {"file":"e36_2000.ogg","rpm":2000,"load":1},
           {"file":"e36_5000.ogg","rpm":5000,"load":1} ], "rs6": [], "supra": [], "mx5": [] }
Potrzebne są co najmniej dwa różne obroty.

DANE
Konta, garaż i statystyki są zapisywane trwale w %APPDATA%\\DRIFT_CORE\\data (Windows), poza folderem gry. Aktualizacja lub podmiana plików gry nie kasuje kont ani wyników. Przy pierwszym uruchomieniu nowej wersji dane z lokalnego folderu data zostaną skopiowane, jeśli profil jeszcze nie istnieje. Hasła są zapisane jako skróty scrypt. Ranking pokazuje TOP 100 graczy.

MODELE I LICENCJE
1997 BMW M3 E36: OUTPISTON, CC BY-NC-SA 4.0 (tylko użytek niekomercyjny).
Toyota Supra MK4: Pooya_dh, CC BY-NC 4.0 (tylko użytek niekomercyjny).
2020 Audi RS6 Avant: Galaxy Car Showroom, CC BY 4.0.
Mazda Miata MX-5: Black Snow, CC BY 4.0.
Kominiarka: local.yany, CC BY 4.0. Wszystkie ze Sketchfab, zmodyfikowane.
Dłonie: WebXR Input Profiles, MIT. Three.js i meshoptimizer: MIT. ws: MIT. Archivo: OFL. Node.js: MIT.


PORT 10000 JUZ ZAJETY
Pliki startowe najpierw sprawdzaja, czy DRIFT CORE juz dziala. Jesli tak,
otwieraja istniejaca gre i nie uruchamiaja drugiego serwera. Jesli port jest
zajety przez inny program, wyswietlaja czytelny komunikat i koncza prace.
