import type { ForgeConfig } from '@electron-forge/shared-types'

const config: ForgeConfig = {
  packagerConfig: {
    name: 'Pare',
    executableName: 'pare',
    icon: './src/assets/pare_dmg_icon_v4',
    asar: {
      unpack: '**/*.node',
    },
    osxUniversal: {
      mergeASARs: true,
    },
    appBundleId: 'com.pare.app',
    appCategoryType: 'public.app-category.productivity',
    ignore: (file: string) => {
      if (!file) return false
      // Keep Vite output plus required runtime native dependencies.
      if (file.startsWith('/.vite')) return false
      if (file === '/node_modules') return false
      if (file.startsWith('/node_modules/better-sqlite3')) return false
      if (file.startsWith('/node_modules/bindings')) return false
      if (file.startsWith('/node_modules/file-uri-to-path')) return false
      if (file === '/package.json') return false
      return true
    },
  },
  makers: [
    {
      name: '@electron-forge/maker-dmg',
      platforms: ['darwin'],
      config: {
        name: 'Pare',
        icon: './src/assets/pare_dmg_icon_v4.icns',
        format: 'ULFO',
        additionalDMGOptions: {
          window: {
            size: { width: 540, height: 380 },
          },
        },
      },
    },
    { name: '@electron-forge/maker-squirrel', platforms: ['win32'] },
    { name: '@electron-forge/maker-zip', platforms: ['linux'] },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-vite',
      config: {
        build: [
          { entry: 'src/electron/main.ts', config: 'vite.main.config.ts' },
          { entry: 'src/electron/preload.ts', config: 'vite.preload.config.ts' },
        ],
        renderer: [{ name: 'main_window', config: 'vite.renderer.config.ts' }],
      },
    },
  ],
}

export default config

