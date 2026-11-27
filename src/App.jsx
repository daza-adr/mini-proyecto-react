import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Carousel from './components/Carousel.jsx';
import RegistrationForm from './components/RegistrationForm.jsx';

export default function App() {
  return (
    <div className="app">
      <Header />
      <main id="inicio">
        <Carousel />
        <RegistrationForm />
      </main>
      <Footer />
    </div>
  );
}
