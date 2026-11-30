# Noto Sans JP / Noto Sans SC 2.004（400 Regular / 600 SemiBold）

- 来源：Google Fonts（`fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;600&family=Noto+Sans+SC:wght@400;600` 给出的静态 TTF，fonts.gstatic.com/s/notosansjp/v57、/s/notosanssc/v41），与设计稿页面加载的是同一版本与实例。2026-11-30 用户同意下载。
- 许可：SIL Open Font License 1.1（https://openfontlicense.org），Copyright Google LLC / Adobe（Noto CJK）。
- 用途：App 新风格（src/ns）的日文 / 中文；PostScript 名 `NotoSansJP-Regular` / `NotoSansJP-SemiBold` / `NotoSansSC-Regular` / `NotoSansSC-SemiBold`。
- 子集（2026-11-30，fonttools 4.69 `pyftsubset --layout-features='*'`，字形与度量不变）：
  - JP：JIS X 0213 第 1 面（euc_jis_2004 两字节全表，含第 1–4 水准汉字）+ 假名 / 标点 / 全角 + src/i18n/ja 全部文案用字 = 12,086 字，每个字重 2.9 MB（原 5.7 MB）。
  - SC：GB2312 全表 + 同上通用段 + src/i18n/zh 全部文案用字 = 11,061 字，每个字重 2.4 MB（原 10.5 MB）。
  - 子集外的字（生僻人名用字等）由 iOS 回退到系统字显示，不会变方框。新增文案用到子集外的字时重跑子集（做法见 sprints/NS-app/README.md §5）。
