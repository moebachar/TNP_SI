module.exports = {
  appId: "com.tnp.si.desktop",
  productName: "TNP Information Systems",
  copyright: "Copyright © 2025 TNP",
  directories: {
    output: "dist"
  },
  files: [
    "build/**/*",
    "public/electron.js",
    "public/TNP.png"
  ],
  win: {
    target: "nsis",
    icon: "public/TNP.png",
    artifactName: "TNP-SI-Desktop-Setup-${version}.exe"
  },
  nsis: {
    oneClick: false,
    allowElevation: true,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "TNP Information Systems"
  }
};