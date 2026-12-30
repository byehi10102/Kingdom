import {
  Castle,
  House,
  Wheat,
  Pickaxe,
  Church,
  Shield,
  Trees,
  Mountain,
  Coins,
  Users,
  Smile,
  Hammer,
  BookOpen,
  ScrollText,
  Settings,
  Pause,
  Play,
  FastForward,
  CircleHelp,
  X,
  RotateCw,
  Volume2,
  VolumeX,
  Compass,
  Swords,
  Fish,
  Wind,
  Warehouse,
  Flame,
  Crosshair,
  Flag,
  MapPin,
  ArrowUp,
  Undo2,
  Store,
  Plus,
  Minus,
  Sun,
  Moon,
  CloudRain,
  Axe,
  Anvil,
  Leaf,
  Crown,
  Handshake,
  Save,
  FolderOpen,
  Trash2,
  ChevronRight,
  ChevronLeft,
  CircleAlert,
  Clock,
  Bell,
  Menu,
  Eye,
  Droplets,
  Utensils,
} from 'lucide'
const shapes = {
  Castle,
  House,
  Wheat,
  Pickaxe,
  Church,
  Shield,
  Trees,
  Mountain,
  Coins,
  Users,
  Smile,
  Hammer,
  BookOpen,
  ScrollText,
  Settings,
  Pause,
  Play,
  FastForward,
  CircleHelp,
  X,
  RotateCw,
  Volume2,
  VolumeX,
  Compass,
  Swords,
  Fish,
  Wind,
  Warehouse,
  Flame,
  Crosshair,
  Flag,
  MapPin,
  ArrowUp,
  Undo2,
  Store,
  Plus,
  Minus,
  Sun,
  Moon,
  CloudRain,
  Axe,
  Anvil,
  Leaf,
  Crown,
  Handshake,
  Save,
  FolderOpen,
  Trash2,
  ChevronRight,
  ChevronLeft,
  CircleAlert,
  Clock,
  Bell,
  Menu,
  Eye,
  Droplets,
  Utensils,
}
export const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${shapes[
    k
  ]
    .map(
      ([t, a]) =>
        `<${t} ${Object.entries(a)
          .map(([key, v]) => `${key}="${v}"`)
          .join(' ')}/>`,
    )
    .join('')}</svg>`
export const crest = `<svg viewBox="0 0 52 61" aria-hidden="true"><path fill="#a7382d" stroke="#f4c572" stroke-width="2.5" d="M3 5Q26 11 49 5V31Q48 46 26 57Q4 46 3 31Z"/><path fill="#d95d35" d="M6 9L26 12V53Q7 43 6 30Z"/><path fill="#ffe19a" d="M13 17L20 23L26 14L32 23L39 17L36 31H16ZM16 33H36V36H16ZM23 40L26 37L29 40L26 44Z"/></svg>`
const art = {
  wood: '<path fill="#9a502a" d="M3 18L19 4L28 11L13 27Z"/><path fill="#d98943" d="M3 18L19 4L24 5L9 20ZM13 23L27 9L28 13L14 27Z"/><circle cx="9" cy="23" r="6" fill="#f3c06c"/><circle cx="9" cy="23" r="3" fill="none" stroke="#ac6132"/><path d="M12 14L10 7L14 6L17 11" fill="#a96836"/>',
  stone:
    '<path fill="#858fa1" d="M2 22L9 9L20 5L29 14L27 24L16 28Z"/><path fill="#d2dae0" d="M2 22L10 9L20 5L17 15Z"/><path fill="#a9b7bf" d="M20 5L29 14L17 15Z"/><path fill="#58657a" d="M17 15L29 14L27 24L16 28Z"/>',
  food: '<path stroke="#e0982e" stroke-width="2.5" d="M5 29L23 8M11 21L8 9M16 15L14 5M11 22L23 22M16 17L26 16"/><path fill="#ffcc53" d="M18 13Q18 3 28 2Q28 12 18 13M13 18Q3 16 6 7Q13 8 13 18M18 13Q10 10 13 3Q19 4 18 13M15 18Q22 10 29 15Q24 21 15 18M10 23Q19 17 24 22Q17 28 10 23M8 24Q1 22 3 15Q9 16 8 24"/>',
  gold: '<g stroke="#a56620" stroke-width="1.3"><ellipse fill="#d9941e" cx="12" cy="23" rx="10" ry="5"/><ellipse fill="#ffda5e" cx="12" cy="19" rx="10" ry="5"/><circle fill="#ffbd29" cx="20" cy="12" r="9"/><circle cx="20" cy="12" r="6" fill="#ffe26a"/></g><path fill="#d58917" d="M20 7L23 12L20 17L17 12Z"/>',
  people:
    '<path fill="#478bc1" d="M1 26V21Q8 9 16 20V26Z"/><circle fill="#e8a465" cx="8" cy="12" r="5"/><path fill="#70c4c2" d="M10 28V23Q19 9 30 22V28Z"/><circle fill="#ffd693" cx="20" cy="11" r="7"/><path fill="#85482c" d="M13 11Q12 2 21 3Q28 3 27 11L19 7Z"/>',
  joy: '<circle cx="16" cy="16" r="13" fill="#f8c34c"/><circle cx="11" cy="13" r="1.7"/><circle cx="21" cy="13" r="1.7"/><path d="M10 19Q16 27 22 19" stroke="#663920" stroke-width="2" fill="none"/>',
  coal: '<path fill="#2f2c2c" d="M4 23L8 13L17 9L26 13L29 22L22 28H10Z"/><path fill="#4a4545" d="M8 13L17 9L19 16L10 18Z"/><path fill="#171616" d="M19 16L26 13L29 22L22 28L18 22Z"/><path fill="#6a6464" d="M12 14L16 12L17 15L13 16Z"/>',
  iron: '<path fill="#8a5a45" d="M3 22L9 10L20 6L29 14L27 25L15 28Z"/><path fill="#b97d5f" d="M3 22L10 10L20 6L17 16Z"/><path fill="#6b4234" d="M17 16L29 14L27 25L15 28Z"/><path fill="#d59a7c" d="M12 12L17 10L16 14L12 15Z"/>',
  tools: '<path fill="#8d99a6" d="M5 15L14 6L19 11L10 20Z"/><rect x="12.5" y="14" width="4" height="15" rx="1.5" transform="rotate(45 12.5 14)" fill="#9a6234"/><path fill="#c8d2dc" d="M14 6L19 11L21 9L16 4Z"/><circle cx="22" cy="22" r="5" fill="#5c6772"/><circle cx="22" cy="22" r="2" fill="#8d99a6"/><rect x="21" y="4" width="4" height="13" rx="1.5" fill="#a9743c"/><path fill="#6e909f" d="M17 5H29V9H17Z"/>',
  fish: '<path fill="#4fa6c9" d="M3 16Q10 7 19 13L28 6L26 16L28 26L19 19Q10 25 3 16Z"/><path fill="#86d0e6" d="M5 15Q10 9 18 14L10 17Z"/><circle cx="10" cy="14" r="1.8" fill="#173c4d"/><path fill="#2b7a99" d="M19 13L26 16L19 19Z"/>',
  bread: '<path fill="#c98a3f" d="M4 20Q4 10 16 8Q28 10 28 20V24H4Z"/><path fill="#e8b061" d="M7 18Q8 11 16 10Q24 11 25 18Z"/><path stroke="#8a5a24" stroke-width="1.6" d="M10 13L13 18M16 11L19 17M22 13L24 19"/>',
  fruit: '<circle cx="16" cy="19" r="9" fill="#d94a3a"/><path fill="#e8725f" d="M9 17Q10 11 16 11Q13 14 12 19Z"/><path stroke="#6a4426" stroke-width="2" d="M16 10Q16 5 20 4"/><path fill="#5f9b3b" d="M17 7Q22 3 25 7Q21 10 17 7Z"/>',
  meat: '<path fill="#b8563c" d="M5 20Q4 10 14 8Q22 7 26 14Q29 21 22 24Q14 27 8 25Z"/><path fill="#e08565" d="M9 17Q10 11 16 11Q13 15 12 20Z"/><circle cx="21" cy="18" r="2.4" fill="#f3d2b3"/>',
  meals: '<path fill="#8a5a34" d="M3 15H29Q27 27 16 27Q5 27 3 15Z"/><path fill="#e8b061" d="M6 15Q16 11 26 15Z"/><circle cx="11" cy="12" r="1.6" fill="#7fae43"/><circle cx="18" cy="11" r="1.6" fill="#d95b3a"/>',
  pigs: '<ellipse cx="16" cy="19" rx="10" ry="7.5" fill="#f0a6a3"/><circle cx="25" cy="16" r="5" fill="#f6b8b5"/><circle cx="6.5" cy="15" r="4" fill="#e89492"/><ellipse cx="26" cy="17" rx="2.6" ry="2" fill="#e58e8c"/><circle cx="24" cy="14.3" r="0.9" fill="#3b2b2b"/><rect x="10" y="23" width="3" height="7" rx="1" fill="#d98886"/><rect x="19" y="23" width="3" height="7" rx="1" fill="#d98886"/>',
  Village:
    '<path fill="#ffdd9e" d="M6 13H26V29H6Z"/><path fill="#ad5932" d="M6 15H26V18H6ZM12 21H19V29H12ZM22 6H26V15H22Z"/><path fill="#e4663e" d="M1 16L16 3L31 16Z"/><path fill="#ffab62" d="M2 16L16 3L16 7L6 16Z"/><rect x="14" y="10" width="4" height="5" fill="#75402b"/>',
  Industry:
    '<path fill="#ca8545" d="M4 27L23 6L26 9L8 30Z"/><path fill="#b9cfdb" d="M9 4Q29 3 29 24L24 16L17 10Z"/><path fill="#e5f2e8" d="M9 4Q23 1 28 15L21 8Z"/><path fill="#f4b854" d="M16 10L21 5L26 10L21 15Z"/>',
  Civic:
    '<path fill="#eed698" d="M5 28V18L18 11L29 19V28ZM6 14H16V28H6Z"/><path fill="#4b9da7" d="M2 14L11 2L20 14ZM16 12L22 9L32 20L28 20L22 15L16 20Z"/><path fill="#724532" d="M9 16H13V21H9ZM19 28V22Q22 17 25 22V28Z"/><path fill="#ffc748" d="M11 1H19L16 3L19 5H11Z"/>',
  Defense:
    '<path fill="#ebc16b" d="M3 5L16 2L29 5V17Q27 26 16 31Q4 25 3 17Z"/><path fill="#427898" d="M6 8L16 5L26 8V17Q24 23 16 27Q8 23 6 17Z"/><path fill="#295276" d="M16 5L26 8V17Q24 23 16 27Z"/><path fill="#ffe09b" d="M14 10H18V14H22V17H18V22H14V17H10V14H14Z"/>',
}
art.Food = art.food
art.grain = art.food
art.armaments = '<path fill="#8d99a6" d="M16 2L28 6V15Q27 24 16 30Q5 24 4 15V6Z"/><path fill="#c8d2dc" d="M16 5L25 8V15Q24 22 16 27Z"/><path fill="#b04a3a" d="M16 8L22 10V15Q21 20 16 23Z"/><path fill="#f0d27a" d="M6 11L16 22L26 11" stroke="#6b4a22" stroke-width="2" fill="none"/><rect x="14.5" y="1" width="3" height="9" rx="1" fill="#5d6a78"/>'
art.Castle = '<path fill="#d4c7aa" d="M5 29V14h4V9l3 3 4-3 4 3 3-3v5h4v15Z"/><path fill="#9c9686" d="M5 29V21h22v8Z"/><path fill="#7e3030" d="M13 29v-7q3-4 6 0v7Z"/><path fill="#7e3030" d="M24 3h7v11l-3.5-3L24 14Z"/><path fill="#ffe09b" d="M3 15l13-5 13 5v3H3Z"/>'
art.Town = art.Village
art.Advanced = '<path fill="#eed698" d="M5 28V18h7V13h8v5h7v10ZM9 16v-5q0-4 3-6 1 4 1 8H9ZM19 13V8q0-4 3-6 1 4 1 8h-2Z"/><path fill="#4b9da7" d="M10 14l9-10 11 7-3 3-8-6-6 8Z"/><path fill="#ffc748" d="M5 29h23v2H5Z"/><path fill="#724532" d="M14 29v-6h5v6Z"/>'
art.Maritime = '<path fill="#8c5a34" d="M3 21h26l-5 7H9Z"/><path fill="#d49a55" d="M4 21h24l-2 4H7Z"/><path fill="#f0e1bd" d="M15 3v16h11q-3-11-11-16Z"/><path fill="#fff6df" d="M13 5v14H5q2-9 8-14Z"/><path fill="#6b452c" d="M14 27h2V2h-2Z"/>'
art.Dragon = '<path fill="#a94a35" d="M3 25c5-1 6-7 11-9-2-3 1-7 4-7l2-5 4 5 4 2-4 2 2 4-5 1-1 6 4 5-7-2-4 5-3-6-5 2Z"/><path fill="#f0b65e" d="M18 12l3 2-3 1Z"/><path fill="#733325" d="M9 16L3 10l2 8Z"/>'
art.Parks = '<path fill="#6a4931" d="M14 30h4V17h-4Z"/><path fill="#8ab54b" d="M16 2Q6 10 6 16q0 5 6 5h8q6 0 6-5 0-6-10-14Z"/><path fill="#a8cf61" d="M16 4Q9 12 10 15h5V5Z"/><circle cx="23" cy="14" r="2" fill="#e5664b"/><circle cx="9" cy="16" r="1.8" fill="#f4c94e"/>'
export const pic = (k) => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="#5d3623">${art[k] || art.Village}</svg>`
