// Indonesian grammar from A1 to B1. The levels are estimates.
import { grammarPoints } from "../grammar";

export const GRAMMAR = grammarPoints({
  1: `
adalah …|to be, between two nouns; often left out|noun + adalah + noun|Bandung [adalah] kota besar.=Bandung is a big city.|Ibu saya [adalah] guru.=My mother is a teacher.
bukan …|not, before a noun|bukan + noun|Saya [bukan] dokter.=I am not a doctor.|Itu [bukan] tas saya.=That is not my bag.
tidak …|not, before a verb or an adjective|tidak + verb or adjective|Saya [tidak] mengerti.=I don't understand.|Rumah itu [tidak] besar.=That house is not big.
ini / itu|this; that|noun + ini or itu; at the start, it means "this is" or "that is"|Buku [ini] bagus.=This book is good.|[Itu] mobil ayah saya.=That is my father's car.
rumah besar (kata sifat)|the word that describes comes after the noun|noun + adjective|Saya punya rumah [kecil].=I have a small house.|Rina memakai baju [merah].=Rina is wearing a red shirt.
ada …|there is; to be somewhere|ada + noun; person or thing + ada + place|[Ada] kucing di kamar.=There is a cat in the room.|Ibu [ada] di dapur.=Mother is in the kitchen.
di / ke / dari|at or in; to; from|di, ke or dari + place|Saya tinggal [di] Bandung.=I live in Bandung.|Mereka pergi [ke] pasar.=They are going to the market.
apakah …?|makes a yes or no question|apakah + sentence; often left out when speaking|[Apakah] kamu lapar?=Are you hungry?|[Apakah] ini jalan ke stasiun?=Is this the way to the station?
sudah …|already; have done|sudah + verb|Saya [sudah] makan.=I have already eaten.|Mereka [sudah] pulang.=They have gone home.
belum …|not yet|belum + verb|Saya [belum] mandi.=I haven't had a bath yet.|Keretanya [belum] datang.=The train hasn't come yet.
akan …|will|akan + verb|Kami [akan] pindah bulan depan.=We will move next month.|Besok [akan] hujan.=It will rain tomorrow.
sedang …|is doing right now|sedang + verb|Adik [sedang] tidur.=My little brother is sleeping.|Saya [sedang] belajar bahasa Jepang.=I am studying Japanese.
jangan …|don't|jangan + verb|[Jangan] lari!=Don't run!|[Jangan] lupa membawa payung.=Don't forget to bring an umbrella.
anak-anak (kata ulang)|more than one; all kinds of|the noun, said twice|[Anak-anak] bermain di taman.=The children are playing in the park.|Saya membeli [buku-buku] lama.=I bought some old books.`,
  2: `
-nya|his, her, its or their; the|noun + nya|[Rumahnya] dekat kantor.=Their house is near the office.|Berapa [harganya]?=What is the price?
ber-|makes a verb without an object: to do, to have, to use|ber + root|Kami [berbicara] tentang film.=We talked about films.|Andi [bersepeda] ke sekolah.=Andi cycles to school.
me-|makes a verb that does something to an object|me, mem, men, meng or meny + root|Ayah [membaca] koran.=Father is reading the newspaper.|Ibu [memasak] nasi.=Mother is cooking rice.
di- (pasif)|is done by someone|di + root (+ oleh) + person|Pintu itu [dibuka] oleh guru.=The door was opened by the teacher.|Kue itu [dimakan] adik.=The cake was eaten by my little brother.
yang …|who; which; the one that|noun + yang + description|Orang [yang] duduk di sana guru saya.=The person sitting there is my teacher.|Saya mau [yang] merah.=I want the red one.
lebih … daripada|more … than|lebih + adjective + daripada|Kereta [lebih] cepat daripada bus.=The train is faster than the bus.|Hari ini lebih panas [daripada] kemarin.=Today is hotter than yesterday.
paling … / ter-|the most|paling + adjective; ter + adjective|Ini restoran [paling] mahal di sini.=This is the most expensive restaurant here.|Gunung itu [tertinggi] di Jawa.=That mountain is the highest in Java.
harus …|must; to have to|harus + verb|Kamu [harus] istirahat.=You must rest.|Saya [harus] pergi sekarang.=I have to go now.
bisa / boleh|can; may|bisa + verb: able to; boleh + verb: allowed to|Saya [bisa] berenang.=I can swim.|[Boleh] saya masuk?=May I come in?
pernah …|have done before; ever|pernah + verb|Saya [pernah] tinggal di Bali.=I once lived in Bali.|Apakah kamu [pernah] makan durian?=Have you ever eaten durian?
karena …|because|karena + reason|Budi tidak datang [karena] sakit.=Budi didn't come because of illness.|[Karena] hujan, kami tinggal di rumah.=Because it was raining, we stayed at home.
kalau …|if; when|kalau + sentence|[Kalau] hujan, saya naik taksi.=If it rains, I take a taxi.|Telepon saya [kalau] sudah sampai.=Call me when you have arrived.`,
  3: `
-kan|makes a verb that causes something, or does it for someone|(me +) root + kan|Tolong [matikan] lampu.=Please turn off the light.|Ibu [membelikan] saya sepatu.=Mother bought me shoes.
-i|makes a verb aimed at a person or place|(me +) root + i|Kami [mengunjungi] nenek.=We visited our grandmother.|Banyak orang [menghadiri] rapat itu.=Many people attended the meeting.
ter- (tidak sengaja)|by accident; without meaning to|ter + root|Saya [tertidur] di kereta.=I fell asleep on the train.|Kunci saya [tertinggal] di rumah.=I accidentally left my key at home.
ke- … -an|makes a noun; or says that something bad happens to someone|ke + root + an|[Kesehatan] itu penting.=Health is important.|Kami [kehujanan] di jalan.=We got caught in the rain on the way.
pe- … -an / per- … -an|makes a noun out of an action|pe or per + root + an|[Pekerjaan] saya menarik.=My work is interesting.|[Pertemuan] itu lama sekali.=That meeting was very long.
sebaiknya …|had better; it would be best to|sebaiknya + sentence|[Sebaiknya] kita pulang.=We had better go home.|Kamu [sebaiknya] minum obat.=You had better take some medicine.
supaya / agar|so that|supaya or agar + sentence|Saya belajar [supaya] lulus ujian.=I study so that I pass the exam.|Bicara pelan-pelan [agar] saya mengerti.=Speak slowly so that I understand.
walaupun …|although|walaupun + sentence|[Walaupun] capek, Sari tetap bekerja.=Although tired, Sari kept working.|Kami pergi [walaupun] hujan.=We went although it was raining.
-lah / -kah|-lah makes a request friendlier; -kah makes a question|word + lah or kah|[Duduklah] di sini.=Do sit down here.|[Bisakah] Anda membantu saya?=Could you help me?
makin … makin …|the more …, the more …|makin + adjective, makin + adjective|[Makin] lama makin baik.=It gets better and better with time.|Makin banyak latihan, [makin] lancar.=The more practice, the more fluent.`,
});
