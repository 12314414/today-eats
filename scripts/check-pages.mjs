// 检查线上 Pages 站点是否打包了正确的环境变量
const html = await (await fetch('https://12314414.github.io/today-eats/')).text();
const m = html.match(/\/today-eats\/assets\/index-[^"']+\.js/);
if (!m) {
  console.log('未找到 JS bundle，HTML 片段:', html.slice(0, 300));
  process.exit(1);
}
const js = await (await fetch('https://12314414.github.io' + m[0])).text();
console.log('Supabase URL 已打包:', js.includes('eedgshhergpkxurdaqud.supabase.co'));
console.log('Edge Functions 地址已打包:', js.includes('functions/v1'));
