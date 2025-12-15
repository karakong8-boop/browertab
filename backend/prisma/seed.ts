import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Create a test user
  const user = await prisma.user.upsert({
    where: { email: 'test@example.com' },
    update: {},
    create: {
      email: 'test@example.com',
      name: 'Test User',
      password: '$2b$10$K7L1OJ45/4Y2nIvL0DXbu.b7fxIcXkqhM4L3YhCO7u4tAUfeHh/AK', // 'password123' hashed
      avatar: null,
    },
  });

  console.log('👤 Created user:', user.email);

  // Create categories with subcategories and bookmarks
  const devCategory = await prisma.category.create({
    data: {
      name: '开发工具',
      icon: '🛠️',
      color: '#3b82f6',
      userId: user.id,
      order: 1,
      subcategories: {
        create: [
          {
            name: 'IDE & 编辑器',
            order: 1,
            bookmarks: {
              create: [
                {
                  title: 'Visual Studio Code',
                  url: 'https://code.visualstudio.com/',
                  description: '强大的代码编辑器',
                  favicon: 'https://code.visualstudio.com/favicon.ico',
                  order: 1,
                },
                {
                  title: 'WebStorm',
                  url: 'https://www.jetbrains.com/webstorm/',
                  description: 'JavaScript 和 TypeScript IDE',
                  favicon: 'https://www.jetbrains.com/favicon.ico',
                  order: 2,
                },
              ],
            },
          },
          {
            name: '版本控制',
            order: 2,
            bookmarks: {
              create: [
                {
                  title: 'GitHub',
                  url: 'https://github.com/',
                  description: '代码托管平台',
                  favicon: 'https://github.com/favicon.ico',
                  order: 1,
                },
                {
                  title: 'GitLab',
                  url: 'https://gitlab.com/',
                  description: 'DevOps 平台',
                  favicon: 'https://gitlab.com/favicon.ico',
                  order: 2,
                },
              ],
            },
          },
        ],
      },
    },
  });

  const designCategory = await prisma.category.create({
    data: {
      name: '设计资源',
      icon: '🎨',
      color: '#10b981',
      userId: user.id,
      order: 2,
      subcategories: {
        create: [
          {
            name: 'UI 设计',
            order: 1,
            bookmarks: {
              create: [
                {
                  title: 'Figma',
                  url: 'https://www.figma.com/',
                  description: '协作设计工具',
                  favicon: 'https://www.figma.com/favicon.ico',
                  order: 1,
                },
                {
                  title: 'Adobe XD',
                  url: 'https://www.adobe.com/products/xd.html',
                  description: 'UI/UX 设计工具',
                  favicon: 'https://www.adobe.com/favicon.ico',
                  order: 2,
                },
              ],
            },
          },
          {
            name: '图标库',
            order: 2,
            bookmarks: {
              create: [
                {
                  title: 'Heroicons',
                  url: 'https://heroicons.com/',
                  description: '精美的 SVG 图标',
                  favicon: 'https://heroicons.com/favicon.ico',
                  order: 1,
                },
                {
                  title: 'Feather Icons',
                  url: 'https://feathericons.com/',
                  description: '简洁的开源图标',
                  favicon: 'https://feathericons.com/favicon.ico',
                  order: 2,
                },
              ],
            },
          },
        ],
      },
    },
  });

  const learningCategory = await prisma.category.create({
    data: {
      name: '学习资料',
      icon: '📚',
      color: '#f59e0b',
      userId: user.id,
      order: 3,
      subcategories: {
        create: [
          {
            name: '前端开发',
            order: 1,
            bookmarks: {
              create: [
                {
                  title: 'MDN Web Docs',
                  url: 'https://developer.mozilla.org/',
                  description: 'Web 开发权威文档',
                  favicon: 'https://developer.mozilla.org/favicon.ico',
                  order: 1,
                },
                {
                  title: 'React 官方文档',
                  url: 'https://react.dev/',
                  description: 'React 学习资源',
                  favicon: 'https://react.dev/favicon.ico',
                  order: 2,
                },
              ],
            },
          },
          {
            name: '后端开发',
            order: 2,
            bookmarks: {
              create: [
                {
                  title: 'Node.js 官网',
                  url: 'https://nodejs.org/',
                  description: 'JavaScript 运行时',
                  favicon: 'https://nodejs.org/favicon.ico',
                  order: 1,
                },
                {
                  title: 'Express.js',
                  url: 'https://expressjs.com/',
                  description: 'Node.js Web 框架',
                  favicon: 'https://expressjs.com/favicon.ico',
                  order: 2,
                },
              ],
            },
          },
        ],
      },
    },
  });

  console.log('📁 Created categories:', [devCategory.name, designCategory.name, learningCategory.name]);
  console.log('✅ Database seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });