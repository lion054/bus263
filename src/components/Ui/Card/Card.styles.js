import styled from "styled-components";

// 2026 card: soft border, hover lift, image zoom. Used by home blog, /blog, /work and related posts.
export const CardWrapper = styled.article`
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid var(--line, #e2e8f0);
  border-radius: var(--radius, 16px);
  overflow: hidden;
  transition: transform 0.45s var(--ease-out), box-shadow 0.45s var(--ease-out), border-color 0.3s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: var(--shadow);
    border-color: transparent;
  }

  .mc-media {
    display: block;
    aspect-ratio: 16 / 10;
    overflow: hidden;
    background: var(--line-2, #f1f5f9);
  }
  .mc-media img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.8s var(--ease-out);
  }
  &:hover .mc-media img {
    transform: scale(1.05);
  }
  .mc-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 20px 22px 22px;
  }
  .mc-date {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 0 8px;
    font-size: 13px;
    color: var(--muted, #64748b);
  }
  .mc-date svg {
    width: 14px;
    height: 14px;
  }
  .mc-title {
    margin: 0;
    font-size: 18px;
    line-height: 1.35;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .mc-title a {
    color: var(--ink, #0f172a);
    text-decoration: none;
  }
  .mc-title a:hover {
    color: var(--accent);
  }
  .mc-text {
    flex: 1;
    margin: 10px 0 0;
    font-size: 15px;
    line-height: 1.6;
    color: var(--muted, #64748b);
  }
  .mc-more {
    margin-top: 16px;
    font-size: 14px;
  }
`;
