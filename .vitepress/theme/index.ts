// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import Layout from './Layout.vue'
import BlogIndex from './BlogIndex.vue'
import './web-system.css'
import './custom.css'

export default {
  Layout,
  enhanceApp({ app }: { app: { component: (name: string, component: unknown) => void } }) {
    app.component('BlogIndex', BlogIndex)
  },
}
