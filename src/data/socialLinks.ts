export interface SocialLinkItem {
  id: 'github' | 'linkedin' | 'facebook' | 'instagram' | 'email';
  label: string;
  handle: string;
  /**
   * Replace these URLs with your actual profile links.
   * For email, use "mailto:yourname@example.com".
   * Set url to "" (empty string) to hide any platform from the footer.
   */
  url: string;
}

/**
 * Edit your social profile links here.
 * Any entry with a non-empty `url` will automatically appear in the app footer.
 */
export const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    id: 'facebook',
    label: 'Facebook',
    handle: 'Facebook',
    url: 'https://facebook.com/prottoyXI',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    handle: 'LinkedIn',
    url: 'https://linkedin.com/in/tasnimulx',
  },
  {
    id: 'github',
    label: 'GitHub',
    handle: 'GitHub',
    url: 'https://github.com/tasnimul11',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    handle: 'Instagram',
    url: 'https://instagram.com/tasn.eee.m_',
  },
  {
    id: 'email',
    label: 'Report Error',
    handle: 'Report Error',
    url: 'mailto:tasnimulx@gmail.com',
  },
];
