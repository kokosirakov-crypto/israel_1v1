# Israel 1v1

Браузърна 3D FPS игра за двама: https://kokosirakov-crypto.github.io/israel_1v1/

Статичен сайт: няма сървър и няма стъпка за сглобяване.

- Пускане на място: `python3 -m http.server 8000` в тази папка, после `http://localhost:8000`.
- Качване: копирай папката на какъвто и да е статичен хостинг (GitHub Pages, Netlify, itch.io).
- Двамата играчи се свързват директно (WebRTC). Публичният сървър на PeerJS само ги запознава.
- Картата е в `js/map.js` (`LAYOUT`), оръжията са в `js/weapons.js`, ботът е в `js/bot.js`, протоколът е в `js/net.js`.

Библиотеки: Three.js 0.180 и PeerJS 1.5.5 (MIT), в `js/vendor`.
Звуци: The Free Firearm Sound Library и RPG Audio от Kenney (CC0, обществено достояние), в `sounds`. Музиката е „Хава Нагила“ (народна мелодия) в собствен аранжимент. Подробности: `sounds/LICENSE.txt`.
