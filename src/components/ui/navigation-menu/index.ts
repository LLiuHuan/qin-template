import { cva } from 'class-variance-authority';

export { default as NavigationMenu } from './NavigationMenu.vue';
export { default as NavigationMenuContent } from './NavigationMenuContent.vue';
export { default as NavigationMenuIndicator } from './NavigationMenuIndicator.vue';
export { default as NavigationMenuItem } from './NavigationMenuItem.vue';
export { default as NavigationMenuLink } from './NavigationMenuLink.vue';
export { default as NavigationMenuList } from './NavigationMenuList.vue';
export { default as NavigationMenuTrigger } from './NavigationMenuTrigger.vue';
export { default as NavigationMenuViewport } from './NavigationMenuViewport.vue';

export const navigationMenuTriggerStyle = cva(
  'group bg-background hover:bg-accent-hover hover:text-accent-foreground focus:bg-accent-hover focus:text-accent-foreground data-[state=open]:hover:bg-accent-hover data-[state=open]:text-accent-foreground data-[state=open]:focus:bg-accent-hover data-[state=open]:bg-accent focus-visible:ring-ring/50 inline-flex h-9 w-max items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-[color,background-color,box-shadow,transform] duration-200 ease-out outline-none focus-visible:ring-3 focus-visible:outline-1 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
);
