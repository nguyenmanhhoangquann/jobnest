import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import ZaloContactButton from '../common/ZaloContactButton.jsx';
import BackToTopButton from '../common/BackToTopButton.jsx';

export default function MainLayout() {
  return (
    <div className="app-layout">
      <Navbar />
      <main className="app-main">
        <Outlet />
      </main>
      <Footer />
      <ZaloContactButton />
      <BackToTopButton />
    </div>
  );
}
