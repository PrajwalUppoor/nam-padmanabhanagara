import sys,os; from PIL import Image
d,out,*n=sys.argv[1:]; n=[x for x in n if os.path.exists(f'{d}/{x}.png')]
W=Image.new('RGB',(1920,540*((len(n)+1)//2)))
for i,x in enumerate(n): W.paste(Image.open(f'{d}/{x}.png').convert('RGB').resize((960,540)),((i%2)*960,i//2*540))
W.save(f'{d}/{out}.jpg',quality=88)
