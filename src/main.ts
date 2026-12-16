import './style.css';
import { HomeView } from './views/HomeView/Home';
import { homeHeader, aboutHeader, bookingHeader } from './views/LayoutViews/MainHeader';
import { AboutView } from './views/AboutView/About';
import { BookingView } from './views/BookingView/Booking';
import { AdminDashboardView } from './views/admin/AdminDashboardView/AdminDashboard';
import { AdminStaffView } from './views/admin/AdminStaffView/AdminStaff';
import { AdminLoginView } from './views/admin/AdminLoginView/AdminLogin';
import { Route } from './router/router.interface';
import { Router } from './router/router';

const layoutWrapper: HTMLElement | null = document.getElementById('layout-wrapper');

const routes: Route[] = [
    {
        path: '/',
        kind: 'static',
        header: homeHeader,
        view: HomeView,
    },
    {
        path: '/about',
        kind: 'static',
        header: aboutHeader,
        view: AboutView,
    },
    {
        path: '/buchung',
        kind: 'static',
        header: bookingHeader,
        view: BookingView,
    },
    {
        path: '/admin/login',
        kind: 'static',
        layout: 'blank',
        view: AdminLoginView,
    },
    {
        path: '/admin',
        kind: 'redirect',
        to: '/admin/dashboard',
    },
    {
        path: '/admin/dashboard',
        kind: 'static',
        title: 'Dashboard',
        requiresStaff: true,
        view: AdminDashboardView,
    },
    {
        path: '/admin/mitarbeitende',
        kind: 'static',
        title: 'Mitarbeiterverwaltung',
        requiresAdmin: true,
        view: AdminStaffView,
    },
];

const router = new Router(routes, layoutWrapper);
await router.init();
