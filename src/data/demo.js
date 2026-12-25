export const ASSETS = {
  portrait: './images/silhouette-portrait.jpg',
  avatarNadia: './images/avatar-nadia.jpg',
  avatarBima: './images/avatar-bima.jpg',
  avatarSinta: './images/avatar-sinta.jpg',
  prism: './images/prismatic-glass.jpg',
  pavilion: './images/golden-hour-pavilion.jpg',
};

export function getDefaultState() {
  return {
    plan: 'Starter',
    aiToolsExpanded: true,
    rightPanelOpen: true,
    composerConfig: {
      model: 'Heroes v4.2 Ultra',
      ratio: '4:3',
      style: 'Editorial Indigo',
      attachedAsset: null,
    },
    settings: {
      workspaceName: 'Heroes Creative Studio',
      displayName: 'Nadia Pratama',
      handle: '@nadia_pr',
      email: 'nadia@example.com',
      defaultModel: 'Heroes v4.2 Ultra',
      autoEnhance: true,
      emailDigest: true,
      hdUpscale: true,
    },
    chats: [
      {
        id: 'chat-1',
        title: 'Visual exploration',
        preview: 'Exploring visual styles, moods, and studio lighting...',
        image: null,
        avatars: [ASSETS.avatarNadia, ASSETS.avatarBima],
        timeAgo: '2h ago',
        messages: [
          { role: 'user', text: 'Eksplorasi palet warna Royal Indigo dan Amber Gold untuk kampanye produk Q4.' },
          { role: 'ai', text: 'Saya menyiapkan 3 arah visual: Editorial Minimalis dengan pencahayaan kontras hangat, 3D Glass Refraction, dan Arsitektur Futuristik. Anda ingin mulai dari gaya mana?', image: ASSETS.prism }
        ]
      },
      {
        id: 'chat-2',
        title: 'Image generation',
        preview: 'Creating a futuristic portrait using studio rim light...',
        image: ASSETS.portrait,
        avatars: [ASSETS.avatarNadia],
        timeAgo: '3h ago',
        messages: [
          { role: 'user', text: 'Generate a futuristic side-profile silhouette portrait with warm amber and royal indigo gradient.' },
          { role: 'ai', text: 'Potret siluet futuristik selesai dirender dalam rasio 4:3 dengan transisi cahaya amber-ke-indigo yang halus.', image: ASSETS.portrait }
        ]
      },
      {
        id: 'chat-3',
        title: 'Team session',
        preview: 'Collaborative prompt editing and art direction...',
        image: null,
        avatars: [ASSETS.avatarNadia, ASSETS.avatarBima, ASSETS.avatarSinta],
        timeAgo: '3h ago',
        messages: [
          { role: 'user', text: 'Review prompt untuk paviliun arsitektur minimalis di tepi kolam refleksi.' },
          { role: 'ai', text: 'Prompt telah diperkuat dengan parameter golden-hour sunlight, kurva beton organik, dan refleksi langit indigo.', image: ASSETS.pavilion }
        ]
      },
      {
        id: 'chat-4',
        title: 'Visualisation',
        preview: 'Creating images from text prompts for brand deck...',
        image: null,
        avatars: [ASSETS.avatarNadia, ASSETS.avatarSinta],
        timeAgo: '5h ago',
        messages: [
          { role: 'user', text: 'Buatkan konsep visual 3D kaca prismatik untuk hero banner website Heroes.' },
          { role: 'ai', text: 'Konsep prismatik 3D siap digunakan. Anda dapat menyimpannya ke koleksi Brand Identity.', image: ASSETS.prism }
        ]
      }
    ],
    studioProjects: [
      { id: 'ST-101', title: 'Futuristic Silhouette Study', category: 'Portrait', model: 'Heroes v4.2', status: 'Published', score: 98, credits: 14, date: '2026-12-25', author: 'Nadia Pratama', image: ASSETS.portrait, prompt: 'Minimalist futuristic side-profile silhouette, amber to indigo studio gradient' },
      { id: 'ST-102', title: 'Prismatic Glass Ribbon 3D', category: '3D Render', model: 'Heroes v4.2', status: 'Published', score: 95, credits: 18, date: '2026-12-24', author: 'Bima Mahendra', image: ASSETS.prism, prompt: 'Iridescent 3D glass prism floating in royal indigo caustic light' },
      { id: 'ST-103', title: 'Golden Hour Pavilion', category: 'Architecture', model: 'Heroes v4.0', status: 'In Review', score: 92, credits: 12, date: '2026-12-23', author: 'Sinta Wijaya', image: ASSETS.pavilion, prompt: 'Curved concrete architectural pavilion reflecting indigo sky' },
      { id: 'ST-104', title: 'Editorial Portrait Series #4', category: 'Portrait', model: 'Heroes v4.2', status: 'Published', score: 96, credits: 15, date: '2026-12-22', author: 'Nadia Pratama', image: ASSETS.portrait, prompt: 'Editorial silhouette lighting with warm gold rim' },
      { id: 'ST-105', title: 'Crystal Refraction Key Visual', category: '3D Render', model: 'Heroes v4.2', status: 'Draft', score: 88, credits: 10, date: '2026-12-21', author: 'Bima Mahendra', image: ASSETS.prism, prompt: 'Translucent crystalline sculpture on dark obsidian surface' },
      { id: 'ST-106', title: 'Horizon Coastal Villa', category: 'Architecture', model: 'Heroes v4.0', status: 'Published', score: 94, credits: 16, date: '2026-12-20', author: 'Sinta Wijaya', image: ASSETS.pavilion, prompt: 'Minimalist modern pavilion at dusk with infinity pool' },
      { id: 'ST-107', title: 'Neon Indigo Character Concept', category: 'Portrait', model: 'Heroes v4.2', status: 'In Review', score: 91, credits: 13, date: '2026-12-19', author: 'Nadia Pratama', image: ASSETS.portrait, prompt: 'Stylized futuristic portrait with soft indigo glow' },
    ],
    communityPosts: [
      { id: 'CM-201', title: 'Amber & Indigo Silhouette', creator: 'Nadia Pratama', category: 'Portrait', likes: 342, views: 2840, status: 'Featured', date: '2026-12-25', image: ASSETS.portrait, avatar: ASSETS.avatarNadia, liked: false },
      { id: 'CM-202', title: 'Caustic Prism Flow', creator: 'Bima Mahendra', category: '3D Art', likes: 289, views: 2150, status: 'Featured', date: '2026-12-24', image: ASSETS.prism, avatar: ASSETS.avatarBima, liked: true },
      { id: 'CM-203', title: 'Solstice Concrete Pavilion', creator: 'Sinta Wijaya', category: 'Architecture', likes: 215, views: 1790, status: 'Approved', date: '2026-12-23', image: ASSETS.pavilion, avatar: ASSETS.avatarSinta, liked: false },
      { id: 'CM-204', title: 'Chromatic Glass Loop', creator: 'Raka Putra', category: '3D Art', likes: 178, views: 1420, status: 'Approved', date: '2026-12-22', image: ASSETS.prism, avatar: ASSETS.avatarBima, liked: false },
      { id: 'CM-205', title: 'Dusk Horizon Geometry', creator: 'Dina Larasati', category: 'Architecture', likes: 164, views: 1280, status: 'Pending', date: '2026-12-21', image: ASSETS.pavilion, avatar: ASSETS.avatarSinta, liked: false },
      { id: 'CM-206', title: 'Obsidian Profile Study', creator: 'Nadia Pratama', category: 'Portrait', likes: 248, views: 1960, status: 'Featured', date: '2026-12-20', image: ASSETS.portrait, avatar: ASSETS.avatarNadia, liked: false },
    ],
    collections: [
      { id: 'CL-301', title: 'Brand Campaign Q4', category: 'Marketing', itemCount: 24, visibility: 'Team', status: 'Active', updated: '2026-12-25', owner: 'Nadia Pratama', image: ASSETS.portrait },
      { id: 'CL-302', title: '3D Glass & Prism Pack', category: '3D Assets', itemCount: 18, visibility: 'Public', status: 'Active', updated: '2026-12-24', owner: 'Bima Mahendra', image: ASSETS.prism },
      { id: 'CL-303', title: 'Architectural Moodboards', category: 'Architecture', itemCount: 31, visibility: 'Team', status: 'Active', updated: '2026-12-23', owner: 'Sinta Wijaya', image: ASSETS.pavilion },
      { id: 'CL-304', title: 'Editorial Portraits 2026', category: 'Portrait', itemCount: 15, visibility: 'Private', status: 'Archived', updated: '2026-12-20', owner: 'Nadia Pratama', image: ASSETS.portrait },
      { id: 'CL-305', title: 'UI Hero Backgrounds', category: 'Product', itemCount: 12, visibility: 'Public', status: 'Active', updated: '2026-12-19', owner: 'Bima Mahendra', image: ASSETS.prism },
      { id: 'CL-306', title: 'Pitch Deck Visuals', category: 'Marketing', itemCount: 9, visibility: 'Private', status: 'Review', updated: '2026-12-18', owner: 'Sinta Wijaya', image: ASSETS.pavilion },
    ],
    libraryAssets: [
      { id: 'LB-401', title: 'silhouette_indigo_4k.jpg', category: 'Portrait', resolution: '3840x2880', sizeMB: 4.8, status: 'Ready', date: '2026-12-25', image: ASSETS.portrait },
      { id: 'LB-402', title: 'prism_ribbon_caustics.jpg', category: '3D Render', resolution: '3840x2880', sizeMB: 6.2, status: 'Ready', date: '2026-12-24', image: ASSETS.prism },
      { id: 'LB-403', title: 'pavilion_sunset_pool.jpg', category: 'Architecture', resolution: '4096x3072', sizeMB: 7.4, status: 'Ready', date: '2026-12-23', image: ASSETS.pavilion },
      { id: 'LB-404', title: 'nadia_studio_avatar.jpg', category: 'Avatar', resolution: '1024x1024', sizeMB: 1.4, status: 'Ready', date: '2026-12-22', image: ASSETS.avatarNadia },
      { id: 'LB-405', title: 'bima_designer_avatar.jpg', category: 'Avatar', resolution: '1024x1024', sizeMB: 1.2, status: 'Processing', date: '2026-12-21', image: ASSETS.avatarBima },
      { id: 'LB-406', title: 'glass_shader_v3.jpg', category: '3D Render', resolution: '2560x1920', sizeMB: 3.9, status: 'Archived', date: '2026-12-19', image: ASSETS.prism },
    ],
    notifications: [
      { id: 'NT-01', title: 'Render HD Selesai', message: 'Futuristic Silhouette Study selesai dirender dalam resolusi 4K.', category: 'Studio', status: 'Unread', time: '5m ago', date: '2026-12-25' },
      { id: 'NT-02', title: 'Komentar Tim Baru', message: 'Bima Mahendra menambahkan catatan pada Team session.', category: 'Team', status: 'Unread', time: '22m ago', date: '2026-12-25' },
      { id: 'NT-03', title: 'Karya Masuk Featured', message: 'Amber & Indigo Silhouette terpilih di galeri Community.', category: 'Community', status: 'Unread', time: '1h ago', date: '2026-12-25' },
      { id: 'NT-04', title: 'Style Preset Diperbarui', message: 'Sinta Wijaya memperbarui preset Editorial Indigo v2.', category: 'AI Tools', status: 'Unread', time: '2h ago', date: '2026-12-25' },
      { id: 'NT-05', title: 'Ekspor Koleksi Siap', message: 'Arsip Brand Campaign Q4 (24 aset) siap diunduh.', category: 'Collections', status: 'Unread', time: '3h ago', date: '2026-12-25' },
      { id: 'NT-06', title: 'Peringatan Kuota 75%', message: 'Pemakaian kredit bulanan mencapai 75% dari paket Starter.', category: 'System', status: 'Unread', time: '4h ago', date: '2026-12-25' },
      { id: 'NT-07', title: 'Prompt Assist Tersimpan', message: 'Template Architecture Golden Hour telah disinkronkan.', category: 'AI Tools', status: 'Unread', time: '5h ago', date: '2026-12-24' },
      { id: 'NT-08', title: 'Undangan Kolaborasi', message: 'Raka Putra bergabung ke workspace Heroes Studio.', category: 'Team', status: 'Unread', time: '6h ago', date: '2026-12-24' },
      { id: 'NT-09', title: 'Pembaruan Model v4.2', message: 'Mesin render Heroes v4.2 Ultra kini aktif untuk seluruh proyek.', category: 'System', status: 'Read', time: '1d ago', date: '2026-12-23' },
    ],
    teamMembers: [
      { id: 'TM-01', name: 'Nadia Pratama', email: 'nadia@example.com', role: 'Admin', status: 'Active', projects: 42, joined: '2025-03-12', avatar: ASSETS.avatarNadia },
      { id: 'TM-02', name: 'Bima Mahendra', email: 'bima@example.com', role: 'Art Director', status: 'Active', projects: 31, joined: '2025-05-19', avatar: ASSETS.avatarBima },
      { id: 'TM-03', name: 'Sinta Wijaya', email: 'sinta@example.com', role: 'Product Designer', status: 'Active', projects: 28, joined: '2025-07-04', avatar: ASSETS.avatarSinta },
      { id: 'TM-04', name: 'Raka Putra', email: 'raka@example.com', role: 'Prompt Engineer', status: 'Pending', projects: 11, joined: '2026-11-15', avatar: ASSETS.avatarBima },
      { id: 'TM-05', name: 'Dina Larasati', email: 'dina@example.com', role: 'Visual Editor', status: 'Active', projects: 19, joined: '2026-02-28', avatar: ASSETS.avatarSinta },
    ],
    stylePresets: [
      { id: 'SY-501', title: 'Editorial Indigo Glow', category: 'Lighting', primaryHex: '#4F46E5', accentHex: '#F59E0B', usage: 184, status: 'Active', image: ASSETS.portrait },
      { id: 'SY-502', title: 'Iridescent Glass 3D', category: 'Material', primaryHex: '#6366F1', accentHex: '#38BDF8', usage: 142, status: 'Active', image: ASSETS.prism },
      { id: 'SY-503', title: 'Golden Hour Concrete', category: 'Architecture', primaryHex: '#D97706', accentHex: '#1E1B4B', usage: 119, status: 'Active', image: ASSETS.pavilion },
      { id: 'SY-504', title: 'Minimalist Obsidian', category: 'Editorial', primaryHex: '#0F172A', accentHex: '#818CF8', usage: 96, status: 'Draft', image: ASSETS.portrait },
      { id: 'SY-505', title: 'Pastel Prism Studio', category: 'Material', primaryHex: '#8B5CF6', accentHex: '#FBBF24', usage: 84, status: 'Active', image: ASSETS.prism },
    ],
    promptTemplates: [
      { id: 'PR-601', title: 'Futuristic Silhouette Portrait', category: 'Portrait', score: 97, uses: 210, status: 'Active', template: 'Minimalist side-profile silhouette, obsidian rim light, smooth amber gold to royal indigo gradient backdrop, 85mm lens, ultra-clean editorial photography' },
      { id: 'PR-602', title: 'Caustic 3D Glass Sculpture', category: '3D Render', score: 94, uses: 165, status: 'Active', template: 'Floating iridescent glass ribbon prism, realistic caustic reflections, royal indigo and warm amber studio key lights, octane render, crisp focus' },
      { id: 'PR-603', title: 'Minimalist Horizon Pavilion', category: 'Architecture', score: 92, uses: 134, status: 'Active', template: 'Curved white concrete architectural pavilion over still infinity pool, golden hour warm light meeting deep indigo twilight sky, wide architectural lens' },
      { id: 'PR-604', title: 'Brand Hero Abstract Wave', category: 'Marketing', score: 89, uses: 98, status: 'Draft', template: 'Silky translucent glass waves in indigo and champagne gold, subtle studio bloom, clean negative space for typography' },
      { id: 'PR-605', title: 'Executive Studio Headshot', category: 'Portrait', score: 95, uses: 148, status: 'Active', template: 'Natural editorial portrait, soft diffused studio daylight, neutral warm backdrop, authentic expression, shallow depth of field' },
    ],
  };
}
