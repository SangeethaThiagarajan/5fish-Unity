import { type Ref, ref } from 'vue'
import { GapMenuType } from '#imports'

const fivefishMenu: GapMenuType[] = [
  {
    name: 'home',
    page: '/',
    icon: 'mdi-home-outline',
    order: 1,
  },
  {
    name: 'search',
    page: '/search',
    icon: 'mdi-magnify',
    order: 2,
  },
]

let cachedMenu: Ref<GapMenuType[]>
export const useGapMenuData = async () => {
  cachedMenu = ref(fivefishMenu.map((item) => Object.assign(new GapMenuType(), item)))
  return cachedMenu
}
